/**
 * In-memory implementation of the subset of the Convex database API that the
 * functions in `convex/` use. Documents are immutable: every write replaces
 * the stored object so cached query results never change underneath React.
 */

export type Doc = Record<string, unknown> & { _id: string; _creationTime: number }
type Expr = ((doc: Doc) => unknown) & { __expr: true }

function expr(fn: (doc: Doc) => unknown): Expr {
  return Object.assign(fn, { __expr: true as const })
}

function evalOperand(value: unknown, doc: Doc) {
  return typeof value === 'function' && (value as Expr).__expr ? (value as Expr)(doc) : value
}

function compare(a: unknown, b: unknown): number {
  if (a === b) return 0
  if (a === undefined || a === null) return -1
  if (b === undefined || b === null) return 1
  return (a as number) < (b as number) ? -1 : 1
}

const filterBuilder = {
  field: (name: string) => expr((doc) => doc[name]),
  eq: (a: unknown, b: unknown) => expr((d) => evalOperand(a, d) === evalOperand(b, d)),
  neq: (a: unknown, b: unknown) => expr((d) => evalOperand(a, d) !== evalOperand(b, d)),
  gt: (a: unknown, b: unknown) => expr((d) => compare(evalOperand(a, d), evalOperand(b, d)) > 0),
  gte: (a: unknown, b: unknown) => expr((d) => compare(evalOperand(a, d), evalOperand(b, d)) >= 0),
  lt: (a: unknown, b: unknown) => expr((d) => compare(evalOperand(a, d), evalOperand(b, d)) < 0),
  lte: (a: unknown, b: unknown) => expr((d) => compare(evalOperand(a, d), evalOperand(b, d)) <= 0),
  and: (...xs: unknown[]) => expr((d) => xs.every((x) => evalOperand(x, d))),
  or: (...xs: unknown[]) => expr((d) => xs.some((x) => evalOperand(x, d))),
  not: (x: unknown) => expr((d) => !evalOperand(x, d)),
}

/** Index range builder: records field predicates (`q.eq('startupId', id).eq(...)`). */
function indexBuilder(predicates: Array<(doc: Doc) => boolean>) {
  const builder = {
    eq: (field: string, value: unknown) => {
      predicates.push((d) => d[field] === value)
      return builder
    },
    gt: (field: string, value: unknown) => {
      predicates.push((d) => compare(d[field], value) > 0)
      return builder
    },
    gte: (field: string, value: unknown) => {
      predicates.push((d) => compare(d[field], value) >= 0)
      return builder
    },
    lt: (field: string, value: unknown) => {
      predicates.push((d) => compare(d[field], value) < 0)
      return builder
    },
    lte: (field: string, value: unknown) => {
      predicates.push((d) => compare(d[field], value) <= 0)
      return builder
    },
  }
  return builder
}

class DemoQuery {
  private predicates: Array<(doc: Doc) => boolean> = []
  private direction: 'asc' | 'desc' = 'asc'

  constructor(private rows: () => Doc[]) {}

  withIndex(_name: string, range?: (q: ReturnType<typeof indexBuilder>) => unknown) {
    if (range) range(indexBuilder(this.predicates))
    return this
  }

  filter(fn: (q: typeof filterBuilder) => unknown) {
    const condition = fn(filterBuilder)
    this.predicates.push((d) => !!evalOperand(condition, d))
    return this
  }

  order(direction: 'asc' | 'desc') {
    this.direction = direction
    return this
  }

  private run(): Doc[] {
    const rows = this.rows().filter((d) => this.predicates.every((p) => p(d)))
    rows.sort((a, b) => a._creationTime - b._creationTime)
    if (this.direction === 'desc') rows.reverse()
    return rows
  }

  async collect() {
    return this.run()
  }
  async take(n: number) {
    return this.run().slice(0, n)
  }
  async first() {
    return this.run()[0] ?? null
  }
  async unique() {
    const rows = this.run()
    if (rows.length > 1) throw new Error('unique() query returned more than one result')
    return rows[0] ?? null
  }
  async *[Symbol.asyncIterator]() {
    for (const row of this.run()) yield row
  }
}

export type DemoSnapshot = { tables: Record<string, Doc[]>; counter: number; clock: number }

export class DemoDatabase {
  tables = new Map<string, Map<string, Doc>>()
  private counter = 1
  private clock = 0

  load(snapshot: DemoSnapshot) {
    this.tables.clear()
    for (const [name, docs] of Object.entries(snapshot.tables)) {
      this.tables.set(name, new Map(docs.map((d) => [d._id, d])))
    }
    this.counter = snapshot.counter
    this.clock = snapshot.clock
  }

  snapshot(): DemoSnapshot {
    const tables: Record<string, Doc[]> = {}
    for (const [name, docs] of this.tables) tables[name] = [...docs.values()]
    return { tables, counter: this.counter, clock: this.clock }
  }

  private table(name: string) {
    let t = this.tables.get(name)
    if (!t) {
      t = new Map()
      this.tables.set(name, t)
    }
    return t
  }

  tableOf(id: string): string | null {
    const i = id.lastIndexOf('_')
    if (i <= 0) return null
    const table = id.slice(0, i)
    return this.tables.get(table)?.has(id) ? table : null
  }

  /** Insert with an explicit creation time (used by the seed). */
  insertAt(table: string, fields: Record<string, unknown>, creationTime: number): string {
    const id = `${table}_${this.counter++}`
    // Keep creation order monotonic, like Convex.
    this.clock = Math.max(this.clock + 1, creationTime)
    const doc = stripUndefined({ ...fields, _id: id, _creationTime: this.clock }) as Doc
    this.table(table).set(id, doc)
    return id
  }

  reader() {
    return {
      get: async (id: string) => {
        if (typeof id !== 'string') return null
        const table = this.tableOf(id)
        return table ? (this.tables.get(table)!.get(id) ?? null) : null
      },
      query: (table: string) => new DemoQuery(() => [...this.table(table).values()]),
      normalizeId: (table: string, id: string) =>
        typeof id === 'string' && this.tables.get(table)?.has(id) ? id : null,
      system: {
        get: async () => null,
        query: () => new DemoQuery(() => []),
      },
    }
  }

  writer() {
    return {
      ...this.reader(),
      insert: async (table: string, fields: Record<string, unknown>) =>
        this.insertAt(table, fields, Date.now()),
      patch: async (id: string, fields: Record<string, unknown>) => {
        const table = this.tableOf(id)
        if (!table) throw new Error(`Document ${id} not found`)
        const existing = this.tables.get(table)!.get(id)!
        this.tables.get(table)!.set(id, stripUndefined({ ...existing, ...fields }) as Doc)
      },
      replace: async (id: string, fields: Record<string, unknown>) => {
        const table = this.tableOf(id)
        if (!table) throw new Error(`Document ${id} not found`)
        const existing = this.tables.get(table)!.get(id)!
        this.tables.get(table)!.set(
          id,
          stripUndefined({
            ...fields,
            _id: id,
            _creationTime: existing._creationTime,
          }) as Doc
        )
      },
      delete: async (id: string) => {
        const table = this.tableOf(id)
        if (table) this.tables.get(table)!.delete(id)
      },
    }
  }
}

function stripUndefined(obj: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v
  return out
}
