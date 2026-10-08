/**
 * Weekly milestone rules (programme v2).
 *
 * - One milestone per Thursday workshop. It unlocks at 21:00 UK time on the
 *   workshop day and is due 7 days later (21:00 the following Thursday).
 * - Full value until the deadline. After that it loses 10% of its original
 *   value per further week (or part week), floored at 50%.
 * - Milestones tagged `decays: false` (e.g. sales weeks) keep full value.
 * - Approve/return only. A returned submission keeps the clock running, so
 *   the value is fixed by when the *approved* submission was made.
 */

export const DUE_AFTER_MS = 7 * 24 * 60 * 60 * 1000
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000
export const DECAY_PER_WEEK = 0.1
export const DECAY_FLOOR = 0.5

export type MilestoneScheduleLike = {
  amount: number
  unlocksAt?: string
  decays?: boolean
}

/** Deadline (ISO) for a milestone that unlocks at `unlocksAt`. */
export function milestoneDueAt(unlocksAt: string): string {
  return new Date(new Date(unlocksAt).getTime() + DUE_AFTER_MS).toISOString()
}

/** Multiplier (0.5–1) applied to the milestone value when submitted at `at`. */
export function decayFactor(milestone: MilestoneScheduleLike, at: number): number {
  if (!milestone.unlocksAt || milestone.decays === false) return 1
  const due = new Date(milestone.unlocksAt).getTime() + DUE_AFTER_MS
  if (!Number.isFinite(due) || at <= due) return 1
  const weeksLate = Math.ceil((at - due) / WEEK_MS)
  return Math.max(DECAY_FLOOR, 1 - DECAY_PER_WEEK * weeksLate)
}

export function milestoneValueAt(milestone: MilestoneScheduleLike, at: number): number {
  return Math.round(milestone.amount * decayFactor(milestone, at) * 100) / 100
}

export function isUnlocked(milestone: { unlocksAt?: string }, now: number): boolean {
  return !milestone.unlocksAt || new Date(milestone.unlocksAt).getTime() <= now
}

/** When the value next drops (null if it no longer can). */
export function nextDecayAt(milestone: MilestoneScheduleLike, now: number): string | null {
  if (!milestone.unlocksAt || milestone.decays === false) return null
  const due = new Date(milestone.unlocksAt).getTime() + DUE_AFTER_MS
  if (decayFactor(milestone, now) <= DECAY_FLOOR) return null
  if (now <= due) return new Date(due).toISOString()
  const weeksLate = Math.ceil((now - due) / WEEK_MS)
  return new Date(due + weeksLate * WEEK_MS).toISOString()
}

/**
 * 21:00 Europe/London on the given date (YYYY-MM-DD), as an ISO string.
 * Handles BST/GMT without a tz library: 21:00 London is 20:00 UTC in summer.
 */
export function ukNinePm(date: string): string {
  const utcGuess = new Date(`${date}T21:00:00.000Z`)
  const londonHour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      hour: '2-digit',
      hour12: false,
    }).format(utcGuess)
  )
  const offsetHours = londonHour - 21
  return new Date(utcGuess.getTime() - offsetHours * 60 * 60 * 1000).toISOString()
}

/** Enrich a milestone with the derived schedule fields the founder UI shows. */
export function withMilestoneSchedule<
  T extends MilestoneScheduleLike & { status: string; lastSubmittedAt?: number },
>(milestone: T, now: number) {
  const unlocked = isUnlocked(milestone, now)
  const dueAt = milestone.unlocksAt ? milestoneDueAt(milestone.unlocksAt) : undefined
  // Value is locked at the latest submission while it's pending/approved.
  const valueAt =
    (milestone.status === 'submitted' || milestone.status === 'approved') &&
    milestone.lastSubmittedAt
      ? milestone.lastSubmittedAt
      : now
  const factor = decayFactor(milestone, valueAt)
  return {
    ...milestone,
    isUnlocked: unlocked,
    dueAt,
    isOverdue: !!dueAt && now > new Date(dueAt).getTime() && milestone.status !== 'approved',
    currentFactor: factor,
    currentValue: Math.round(milestone.amount * factor * 100) / 100,
    nextDecayAt: milestone.status === 'approved' ? null : nextDecayAt(milestone, now),
  }
}
