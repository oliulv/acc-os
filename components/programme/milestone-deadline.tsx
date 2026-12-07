import { cn } from '@/lib/utils'

export type ScheduledMilestone = {
  amount: number
  status: string
  dueDate?: string
  unlocksAt?: string
  decays?: boolean
  isUnlocked?: boolean
  dueAt?: string
  isOverdue?: boolean
  currentFactor?: number
  currentValue?: number
  nextDecayAt?: string | null
  awardedAmount?: number
}

const gbp = (value: number) => `£${value.toLocaleString('en-GB', { maximumFractionDigits: 0 })}`

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })

/**
 * One-line schedule summary for a weekly milestone: when it unlocks or is
 * due, its current value after late decay, and whether it decays at all.
 */
export function MilestoneDeadline({
  milestone: m,
  compact = false,
}: {
  milestone: ScheduledMilestone
  compact?: boolean
}) {
  const factor = m.currentFactor ?? 1
  const value =
    m.status === 'approved' ? (m.awardedAmount ?? m.amount) : (m.currentValue ?? m.amount)
  const reduced = value < m.amount

  let timing: React.ReactNode = null
  if (m.unlocksAt && m.isUnlocked === false) {
    timing = <>Unlocks {when(m.unlocksAt)}</>
  } else if (m.status === 'approved') {
    timing = null
  } else if (m.dueAt) {
    timing = m.isOverdue ? (
      <span className="font-medium text-red-600">Overdue since {when(m.dueAt)}</span>
    ) : (
      <>Due {when(m.dueAt)}</>
    )
  } else if (m.dueDate) {
    timing = (
      <>Due {new Date(m.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</>
    )
  }

  return (
    <p className={cn('text-xs text-muted-foreground', !compact && 'mt-0.5')}>
      {timing}
      {timing && ' · '}
      <span className={cn(reduced && 'font-medium text-orange-600')}>
        {gbp(value)}
        {reduced && (
          <span className="text-muted-foreground font-normal">
            {' '}
            (<s>{gbp(m.amount)}</s> · {Math.round(factor * 100)}%)
          </span>
        )}
      </span>
      {m.decays === false && (
        <span className="ml-1.5 border border-emerald-600/25 bg-emerald-500/10 px-1 text-[10px] font-medium text-emerald-700">
          No decay
        </span>
      )}
      {!compact && m.nextDecayAt && m.status !== 'submitted' && (
        <span>
          {' · '}drops to {Math.round((factor - 0.1) * 100)}% {when(m.nextDecayAt)}
        </span>
      )}
    </p>
  )
}
