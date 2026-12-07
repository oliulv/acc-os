import { getFunctionName } from 'convex/server'
import { DemoDatabase, type DemoSnapshot } from './db'
import { currentClerkId, DEMO_DB_KEY } from './session'

/**
 * A stand-in for ConvexReactClient that runs the real functions from
 * `convex/` in the browser against an in-memory database. Queries are
 * reactive (re-run after every mutation), mutations are transactional, and
 * nothing leaves the page. Third-party actions (Stripe, OpenRouter, Supabase)
 * are replaced by local simulations in `overrides`.
 */

type AnyFn = { _handler: (ctx: unknown, args: unknown) => Promise<unknown> }
export type ModuleMap = Record<string, Record<string, unknown>>
export type ActionOverride = (ctx: ActionCtx, args: Record<string, unknown>) => Promise<unknown>
type ActionCtx = {
  runQuery: (ref: unknown, args?: Record<string, unknown>) => Promise<unknown>
  runMutation: (ref: unknown, args?: Record<string, unknown>) => Promise<unknown>
  storage: ReturnType<DemoConvexClient['storage']>
}

type Entry = {
  name: string
  args: Record<string, unknown>
  value: unknown
  error?: Error
  ready: boolean
  version: number
  listeners: Set<() => void>
}

const QUERY_LATENCY_MS = 250
const MUTATION_LATENCY_MS = 450

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export class DemoConvexClient {
  readonly db = new DemoDatabase()
  private entries = new Map<string, Entry>()
  private version = 0
  private queue: Promise<unknown> = Promise.resolve()
  private saveTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private modules: ModuleMap,
    private overrides: Record<string, ActionOverride>,
    private seed: (db: DemoDatabase) => void
  ) {
    this.restore()
  }

  // ── Persistence ──────────────────────────────────────────────────

  private restore() {
    try {
      const saved = window.localStorage.getItem(DEMO_DB_KEY)
      if (saved) {
        this.db.load(JSON.parse(saved) as DemoSnapshot)
        return
      }
    } catch {
      // Corrupt or unavailable storage — fall through to a fresh seed.
    }
    this.seed(this.db)
    this.persist()
  }

  private persist() {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => {
      try {
        window.localStorage.setItem(DEMO_DB_KEY, JSON.stringify(this.db.snapshot()))
      } catch {
        // Quota exceeded: the session keeps working in memory.
      }
    }, 100)
  }

  reset() {
    window.localStorage.removeItem(DEMO_DB_KEY)
    this.db.load({ tables: {}, counter: 1, clock: 0 })
    this.seed(this.db)
    this.persist()
    this.invalidate()
  }

  // ── Function resolution ──────────────────────────────────────────

  private resolve(name: string): AnyFn {
    const [modulePath, exportName = 'default'] = name.split(':')
    const fn = this.modules[modulePath]?.[exportName] as AnyFn | undefined
    if (!fn?._handler) throw new Error(`Demo backend has no function "${name}"`)
    return fn
  }

  private auth() {
    return {
      getUserIdentity: async () => {
        const subject = currentClerkId()
        return subject ? { subject, tokenIdentifier: `demo|${subject}`, issuer: 'demo' } : null
      },
    }
  }

  storage() {
    const db = this.db
    return {
      generateUploadUrl: async () => 'demo-storage:upload',
      getUrl: async (id: string) => {
        const doc = await db.reader().get(id)
        return (doc?.url as string | undefined) ?? null
      },
      delete: async (id: string) => {
        await db.writer().delete(id)
      },
      store: async (blob: Blob) => storeBlob(db, blob),
      getMetadata: async () => null,
    }
  }

  private scheduler() {
    // Scheduled work (SMS, email, syncs) has no effect in the demo.
    return { runAfter: async () => null, runAt: async () => null, cancel: async () => {} }
  }

  private async runQueryNow(name: string, args: Record<string, unknown>) {
    const fn = this.resolve(name)
    return fn._handler(
      {
        db: this.db.reader(),
        auth: this.auth(),
        storage: this.storage(),
        runQuery: this.runNested,
      },
      args
    )
  }

  private runNested = (ref: unknown, args: Record<string, unknown> = {}) =>
    this.runQueryNow(getFunctionName(ref as never), args)

  private async runMutationNow(name: string, args: Record<string, unknown>) {
    const fn = this.resolve(name)
    const before = this.db.snapshot()
    try {
      const result = await fn._handler(
        {
          db: this.db.writer(),
          auth: this.auth(),
          storage: this.storage(),
          scheduler: this.scheduler(),
          runQuery: this.runNested,
          runMutation: (ref: unknown, a: Record<string, unknown> = {}) =>
            this.runMutationNow(getFunctionName(ref as never), a),
        },
        args
      )
      return result
    } catch (error) {
      this.db.load(before) // transactional: discard partial writes
      throw error
    }
  }

  private serialize<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work)
    this.queue = run.catch(() => undefined)
    return run
  }

  // ── ConvexReactClient surface used by convex/react hooks ─────────

  watchQuery(query: unknown, args: Record<string, unknown> = {}) {
    const name = getFunctionName(query as never)
    const key = `${name}:${JSON.stringify(args)}`
    return {
      onUpdate: (callback: () => void) => {
        const entry = this.ensureEntry(key, name, args)
        entry.listeners.add(callback)
        return () => {
          entry.listeners.delete(callback)
        }
      },
      localQueryResult: () => {
        const entry = this.entries.get(key)
        if (!entry?.ready) return undefined
        if (entry.error) throw entry.error
        return entry.value
      },
      localQueryLogs: () => undefined,
      journal: () => undefined,
    }
  }

  private ensureEntry(key: string, name: string, args: Record<string, unknown>) {
    let entry = this.entries.get(key)
    if (!entry) {
      entry = { name, args, value: undefined, ready: false, version: -1, listeners: new Set() }
      this.entries.set(key, entry)
      void this.compute(entry, QUERY_LATENCY_MS)
    }
    return entry
  }

  private async compute(entry: Entry, delay = 0) {
    const version = this.version
    if (delay) await sleep(delay)
    await this.serialize(async () => {
      try {
        entry.value = await this.runQueryNow(entry.name, entry.args)
        entry.error = undefined
      } catch (error) {
        entry.error = error instanceof Error ? error : new Error(String(error))
      }
      entry.ready = true
      entry.version = version
    })
    for (const listener of entry.listeners) listener()
  }

  private invalidate() {
    this.version++
    for (const [key, entry] of this.entries) {
      if (entry.listeners.size === 0) {
        this.entries.delete(key)
        continue
      }
      void this.compute(entry)
    }
  }

  async mutation(ref: unknown, args: Record<string, unknown> = {}) {
    const name = getFunctionName(ref as never)
    await sleep(MUTATION_LATENCY_MS)
    try {
      return await this.serialize(() => this.runMutationNow(name, args))
    } finally {
      this.persist()
      this.invalidate()
    }
  }

  async action(ref: unknown, args: Record<string, unknown> = {}) {
    const name = getFunctionName(ref as never)
    await sleep(MUTATION_LATENCY_MS)
    const ctx: ActionCtx = {
      runQuery: (r, a = {}) =>
        this.serialize(() => this.runQueryNow(getFunctionName(r as never), a)),
      runMutation: (r, a = {}) =>
        this.serialize(() => this.runMutationNow(getFunctionName(r as never), a)),
      storage: this.storage(),
    }
    try {
      const override = this.overrides[name]
      if (!override) throw new Error('This integration is simulated and unavailable in the demo')
      return await override(ctx, args)
    } finally {
      this.persist()
      this.invalidate()
    }
  }

  async query(ref: unknown, args: Record<string, unknown> = {}) {
    return this.serialize(() => this.runQueryNow(getFunctionName(ref as never), args))
  }

  connectionState() {
    return {
      hasInflightRequests: false,
      isWebSocketConnected: true,
      timeOfOldestInflightRequest: null,
      hasEverConnected: true,
      connectionCount: 1,
      connectionRetries: 0,
      inflightMutations: 0,
      inflightActions: 0,
    }
  }

  subscribeToConnectionState() {
    return () => {}
  }

  prewarmQuery() {}

  setAuth() {}

  clearAuth() {}

  async close() {}

  /** Handles `fetch('demo-storage:upload', { body: file })` from upload forms. */
  async upload(body: Blob) {
    const storageId = await storeBlob(this.db, body)
    this.persist()
    return storageId
  }
}

async function storeBlob(db: DemoDatabase, blob: Blob): Promise<string> {
  // Files up to ~1.5MB are kept as data URLs so they survive a reload.
  const url =
    blob.size < 1_500_000
      ? await new Promise<string>((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.readAsDataURL(blob)
        })
      : URL.createObjectURL(blob)
  return db.insertAt('_storage', { url, size: blob.size, contentType: blob.type }, Date.now())
}
