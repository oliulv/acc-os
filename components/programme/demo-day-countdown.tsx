'use client'

import { useEffect, useState } from 'react'

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

/** Live countdown to Demo Day, shown at the top of the founder dashboard. */
export function DemoDayCountdown({
  demoDayAt,
  currentWeek,
  totalWorkshops,
}: {
  demoDayAt: string
  currentWeek: number
  totalWorkshops: number
}) {
  const target = new Date(demoDayAt).getTime()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const { days, hours, minutes, seconds } = parts(target - now)
  const isPast = target <= now

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 bg-sidebar px-5 py-4 text-sidebar-active-foreground">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-sidebar-muted">
          Demo Day
        </p>
        <p className="text-sm">
          {new Date(demoDayAt).toLocaleDateString('en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
          {totalWorkshops > 0 && (
            <span className="text-sidebar-muted">
              {' · '}Week {currentWeek} of {totalWorkshops}
            </span>
          )}
        </p>
      </div>
      {isPast ? (
        <p className="font-display text-2xl font-bold">It&apos;s Demo Day</p>
      ) : (
        <div className="flex items-end gap-4 tabular-nums" aria-live="off">
          {[
            [days, 'days'],
            [hours, 'hrs'],
            [minutes, 'min'],
            [seconds, 'sec'],
          ].map(([value, label]) => (
            <div key={label as string} className="text-center">
              <p className="font-display text-3xl font-bold leading-none">
                {String(value).padStart(2, '0')}
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-sidebar-muted">
                {label}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
