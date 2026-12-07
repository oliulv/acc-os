'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AlertTriangle, Check, ExternalLink, ListChecks } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

/**
 * Programme Check-In. Deliberately hard to ignore while incomplete: it sits
 * at the top of the dashboard, uses the warning palette, pulses the
 * outstanding count, and has no dismiss. It collapses to a single quiet line
 * once every task is done.
 */
export function CheckInCard() {
  const checkIn = useQuery(api.programme.checkIn)
  const confirmTask = useMutation(api.programme.confirmCheckInTask)
  const [pending, setPending] = useState<string | null>(null)

  if (!checkIn) return null

  const remaining = checkIn.total - checkIn.completed
  const complete = remaining === 0

  if (complete) {
    return (
      <div className="flex items-center gap-2 border border-green-200 bg-green-50/50 px-4 py-2.5 text-sm">
        <Check className="h-4 w-4 text-green-600" />
        <span className="font-medium">Check-In complete</span>
        <span className="text-muted-foreground">
          · {checkIn.completed}/{checkIn.total} tasks done
        </span>
      </div>
    )
  }

  async function toggle(task: 'kickoff' | 'startupSchool', done: boolean) {
    setPending(task)
    try {
      await confirmTask({ task, done })
      if (done) toast.success('Nice — one less thing')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update')
    } finally {
      setPending(null)
    }
  }

  return (
    <Card className="border-2 border-amber-400 bg-amber-50/60">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          Complete your Check-In
        </CardTitle>
        <span className="relative inline-flex items-center gap-1.5 bg-amber-400 px-2 py-0.5 text-xs font-semibold text-black">
          <span className="absolute inset-0 animate-ping bg-amber-400/60" aria-hidden />
          <span className="relative">
            {checkIn.completed}/{checkIn.total} done · {remaining} left
          </span>
        </span>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-amber-900">
          You&apos;re not fully onboarded yet. Finish these {remaining} task
          {remaining === 1 ? '' : 's'} — this box stays here until you do.
        </p>
        <div className="h-1.5 bg-amber-200">
          <div
            className="h-full bg-amber-500 transition-all"
            style={{ width: `${(checkIn.completed / checkIn.total) * 100}%` }}
          />
        </div>
        <div className="space-y-2">
          {checkIn.tasks.map((task) => (
            <div
              key={task.key}
              className={cn(
                'flex items-center gap-3 border bg-background px-3 py-2.5',
                task.done ? 'opacity-60' : 'border-amber-300'
              )}
            >
              {task.confirmable ? (
                <button
                  type="button"
                  aria-label={
                    task.done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`
                  }
                  disabled={pending === task.key}
                  onClick={() => toggle(task.key as 'kickoff' | 'startupSchool', !task.done)}
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center border-2',
                    task.done
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-amber-500'
                  )}
                >
                  {task.done && <Check className="h-3.5 w-3.5" />}
                </button>
              ) : (
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center border-2',
                    task.done
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-amber-500'
                  )}
                >
                  {task.done && <Check className="h-3.5 w-3.5" />}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm font-medium', task.done && 'line-through')}>
                  {task.title}
                </p>
                <p className="text-xs text-muted-foreground">{task.description}</p>
              </div>
              {!task.done && task.href && (
                <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                  {task.href.startsWith('/') ? (
                    <Link href={task.href}>Finish</Link>
                  ) : (
                    <a
                      href={task.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </Button>
              )}
            </div>
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ListChecks className="h-3.5 w-3.5" />
          Last step is YC Startup School — tick it once you&apos;ve enrolled.
        </p>
      </CardContent>
    </Card>
  )
}
