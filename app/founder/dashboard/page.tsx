'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Target,
  FileText,
  Building2,
  Plug,
  Clock,
  Send,
  Check,
  Calendar,
  ExternalLink,
  Eye,
  CheckCircle,
  Megaphone,
  Trophy,
  Flame,
  Github,
  Lock,
} from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import type { Id } from '@/convex/_generated/dataModel'
import { DemoDayCountdown } from '@/components/programme/demo-day-countdown'
import { CheckInCard } from '@/components/programme/check-in-card'
import { MilestoneDeadline } from '@/components/programme/milestone-deadline'

export default function FounderDashboard() {
  const user = useQuery(api.users.current)
  const startup = useQuery(api.founderStartup.get)
  const milestones = useQuery(api.milestones.listForFounder)
  const fundingSummary = useQuery(api.funding.summaryForFounder)
  const invoicesData = useQuery(api.invoices.listForFounder)
  const nextEvent = useQuery(api.cohortEvents.nextForFounder)
  const integrationStatus = useQuery(api.integrations.status)
  const trackerWebsites = useQuery(api.trackerWebsites.list)
  const recentAnnouncements = useQuery(api.announcements.recentForFounder)
  const leaderboardData = useQuery(api.leaderboard.computeLeaderboardForFounder)
  const currentWeeklyUpdate = useQuery(api.weeklyUpdates.getCurrent)
  const updateStreak = useQuery(api.weeklyUpdates.getCurrentStreak, {})
  const programme = useQuery(api.programme.overview)
  const registerEvent = useMutation(api.cohortEvents.register)
  const [isRegistering, setIsRegistering] = useState(false)

  const handleRegister = useCallback(
    async (eventId: Id<'cohortEvents'>) => {
      setIsRegistering(true)
      try {
        await registerEvent({ eventId })
        toast.success('Registered for event')
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to register')
      } finally {
        setIsRegistering(false)
      }
    },
    [registerEvent]
  )

  const isLoading =
    user === undefined ||
    startup === undefined ||
    milestones === undefined ||
    fundingSummary === undefined ||
    invoicesData === undefined

  const fullIntegrationStatus = useQuery(api.integrations.fullStatus)
  const hasStripe = integrationStatus?.stripe?.status === 'active'
  const hasTracker = (trackerWebsites?.length ?? 0) > 0
  const trackerHasEvents = trackerWebsites?.some((w) => w.lastEventAt) ?? false
  const hasGithub = (fullIntegrationStatus?.githubConnections?.length ?? 0) > 0
  const hasSocial = (fullIntegrationStatus?.social?.length ?? 0) > 0
  const hasAnyIntegration = hasStripe || hasTracker || hasGithub || hasSocial
  const integrationsLoaded =
    integrationStatus !== undefined &&
    trackerWebsites !== undefined &&
    fullIntegrationStatus !== undefined

  const hasStartup = startup !== null

  const unlocked = fundingSummary?.unlocked ?? 0
  const claimable = fundingSummary?.claimable ?? 0
  const deployed = fundingSummary?.deployed ?? 0
  const committed = fundingSummary?.committed ?? 0
  const available = fundingSummary?.available ?? 0
  const baseline = fundingSummary?.baseline ?? 0
  const cappedDeployed = Math.max(0, Math.min(deployed, claimable))
  const unlockedPct = baseline > 0 ? (unlocked / baseline) * 100 : 0
  const deployedPct = claimable > 0 ? (cappedDeployed / claimable) * 100 : 0
  const committedPct =
    claimable > 0 ? (Math.min(committed, claimable - cappedDeployed) / claimable) * 100 : 0
  const unlockedPctRounded = Math.round(unlockedPct)
  const pendingInvoices = invoicesData?.pendingCount ?? 0

  // Open milestones first (oldest unlock = most urgent), then the next locked one.
  const upcomingMilestones = (milestones ?? [])
    .filter(
      (m) => m.status === 'waiting' || m.status === 'submitted' || m.status === 'changes_requested'
    )
    .sort((a, b) => {
      if (a.isUnlocked !== b.isUnlocked) return a.isUnlocked ? -1 : 1
      const aDue = a.dueAt ?? a.dueDate
      const bDue = b.dueAt ?? b.dueDate
      if (aDue && bDue) return aDue.localeCompare(bDue)
      if (aDue) return -1
      if (bDue) return 1
      return a.sortOrder - b.sortOrder
    })
    .slice(0, 3)

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div>
          <Skeleton className="h-9 w-48 mb-2" />
          <Skeleton className="h-5 w-64" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16 mb-4" />
              <Skeleton className="h-2 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (!hasStartup) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-display">Dashboard</h1>
          <p className="text-muted-foreground">Welcome to your founder portal</p>
        </div>
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No startup found"
          description="No startup is associated with your account. Please contact support for assistance."
        />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight font-display">
          Dashboard: {startup?.startup?.name ?? 'Your Startup'}
        </h1>
        <p className="text-muted-foreground">
          Welcome back{user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}. Here&apos;s how{' '}
          {startup?.startup?.name ?? 'your startup'} is tracking.
        </p>
      </div>

      {programme?.demoDayAt && (
        <DemoDayCountdown
          demoDayAt={programme.demoDayAt}
          currentWeek={programme.currentWeek}
          totalWorkshops={programme.totalWorkshops}
        />
      )}

      <CheckInCard />

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Funding</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-1 flex-col space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Deployed £{deployed.toLocaleString('en-GB')} of £{claimable.toLocaleString('en-GB')}{' '}
                claimable
              </p>
              {baseline > 0 && (
                <span className="text-xs text-muted-foreground">
                  {unlockedPctRounded}% of baseline unlocked
                </span>
              )}
            </div>
            <div
              className={`relative h-2.5 overflow-hidden rounded-full ${unlocked > 0 ? 'bg-emerald-500/25' : 'bg-muted'}`}
            >
              {claimable > 0 && (
                <>
                  <div
                    className="absolute inset-y-0 left-0 bg-blue-600 transition-all"
                    style={{ width: `${deployedPct}%` }}
                  />
                  {committed > 0 && (
                    <div
                      className="absolute inset-y-0 bg-violet-500 transition-all"
                      style={{ left: `${deployedPct}%`, width: `${committedPct}%` }}
                    />
                  )}
                </>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div className="border bg-muted/40 px-2 py-1.5">
                <p className="text-muted-foreground">Unlocked</p>
                <p className="font-medium">£{unlocked.toLocaleString('en-GB')}</p>
              </div>
              <div className="border bg-muted/40 px-2 py-1.5">
                <p className="text-muted-foreground">Deployed</p>
                <p className="font-medium text-blue-600">£{deployed.toLocaleString('en-GB')}</p>
              </div>
              <div className="border bg-muted/40 px-2 py-1.5">
                <p className="text-muted-foreground">Committed</p>
                <p className="font-medium text-violet-600">£{committed.toLocaleString('en-GB')}</p>
              </div>
              <div className="border bg-muted/40 px-2 py-1.5">
                <p className="text-muted-foreground">Available</p>
                <p className="font-medium text-green-600">£{available.toLocaleString('en-GB')}</p>
              </div>
            </div>
            <Link href="/founder/funding" className="mt-auto pt-3 inline-block">
              <Button variant="link" size="sm" className="h-auto p-0">
                View funding details →
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Invoices</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            <div className="text-2xl font-bold font-display">{pendingInvoices}</div>
            <p className="text-xs text-muted-foreground mt-2">
              {pendingInvoices === 0 ? 'All caught up!' : `${pendingInvoices} awaiting review`}
            </p>
            <Link href="/founder/invoices" className="mt-auto pt-3 inline-block">
              <Button variant="link" size="sm" className="h-auto p-0">
                View invoices →
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Milestones + Next Event */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Upcoming Milestones</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            {upcomingMilestones.length > 0 ? (
              <>
                <div className="flex-1 space-y-2">
                  {upcomingMilestones.map((m) => (
                    <Link
                      key={m._id}
                      href={`/founder/milestones/${m._id}`}
                      className="flex items-center gap-3 border px-3 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex-shrink-0">
                        {m.status === 'submitted' ? (
                          <Clock className="h-4 w-4 text-amber-600" />
                        ) : !m.isUnlocked ? (
                          <Lock className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Send className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium truncate">{m.title}</p>
                          {m.status === 'submitted' && (
                            <Badge variant="warning" className="shrink-0 text-[10px] px-1.5 py-0">
                              Pending Review
                            </Badge>
                          )}
                          {m.status === 'changes_requested' && (
                            <Badge variant="warning" className="shrink-0 text-[10px] px-1.5 py-0">
                              Returned
                            </Badge>
                          )}
                          {m.status === 'waiting' && m.isUnlocked && (
                            <Badge variant="secondary" className="shrink-0 text-[10px] px-1.5 py-0">
                              Waiting
                            </Badge>
                          )}
                        </div>
                        <MilestoneDeadline milestone={m} compact />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {(m.status === 'waiting' || m.status === 'changes_requested') &&
                          m.isUnlocked && (
                            <Button size="sm" variant="outline" className="h-7 text-xs" asChild>
                              <span>Submit</span>
                            </Button>
                          )}
                        {m.status === 'submitted' && (
                          <Button size="sm" variant="outline" className="h-7 text-xs" asChild>
                            <span>View</span>
                          </Button>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
                <Link href="/founder/funding" className="mt-auto pt-3 inline-block">
                  <Button variant="link" size="sm" className="h-auto p-0">
                    View all →
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-3  border border-green-200 bg-green-50/50 px-3 py-2.5">
                    <div className="flex-shrink-0">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">All caught up</p>
                      <p className="text-xs text-muted-foreground">
                        No milestones need action right now.
                      </p>
                    </div>
                    <span className="text-[10px] font-medium text-green-600">On track</span>
                  </div>
                </div>
                <Link href="/founder/funding" className="mt-auto pt-3 inline-block">
                  <Button variant="link" size="sm" className="h-auto p-0">
                    View funding details →
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Next Event</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            {nextEvent ? (
              <>
                <div className="flex-1 space-y-2">
                  <div
                    className={`flex items-center gap-3  border px-3 py-2.5 ${nextEvent.isRegistered ? 'border-green-200 bg-green-50/50' : ''}`}
                  >
                    <div className="flex-shrink-0">
                      {nextEvent.isRegistered ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : (
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{nextEvent.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(nextEvent.date).toLocaleDateString('en-GB', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {nextEvent.isRegistered ? (
                        <span className="text-[10px] text-green-600 font-medium flex items-center gap-0.5">
                          <Check className="h-2.5 w-2.5" />
                          Going
                        </span>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs whitespace-nowrap"
                          onClick={() => handleRegister(nextEvent._id)}
                          disabled={isRegistering}
                        >
                          {isRegistering ? '...' : "I'm Attending"}
                        </Button>
                      )}
                      <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                        <a
                          href={nextEvent.lumaEmbedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          View <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </Button>
                    </div>
                  </div>
                </div>
                <Link href="/founder/calendar" className="mt-auto pt-3 inline-block">
                  <Button variant="link" size="sm" className="h-auto p-0">
                    View calendar →
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <p className="flex-1 text-sm text-muted-foreground">No upcoming events</p>
                <Link href="/founder/calendar" className="mt-auto pt-3 inline-block">
                  <Button variant="link" size="sm" className="h-auto p-0">
                    View calendar →
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Leaderboard + Weekly Update */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Leaderboard Position */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leaderboard</CardTitle>
            <Trophy className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            {leaderboardData ? (
              <>
                <div className="flex items-center gap-3">
                  {leaderboardData.myRank ? (
                    <div className="flex h-10 w-10 items-center justify-center bg-primary text-primary-foreground font-bold text-lg">
                      #{leaderboardData.myRank}
                    </div>
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center bg-muted text-muted-foreground">
                      -
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium">
                      {leaderboardData.myRank
                        ? `Ranked #${leaderboardData.myRank}`
                        : 'Not yet ranked'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {leaderboardData.myRank
                        ? `${leaderboardData.myScore.toFixed(1)} points`
                        : 'Need 4+ active categories'}
                    </p>
                  </div>
                </div>
                <Link href="/founder/leaderboard" className="mt-auto pt-3 inline-block">
                  <Button variant="link" size="sm" className="h-auto p-0">
                    View leaderboard →
                  </Button>
                </Link>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Loading...</p>
            )}
          </CardContent>
        </Card>

        {/* Weekly Update */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Weekly Update</CardTitle>
            {(updateStreak ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-orange-600">
                <Flame className="h-3.5 w-3.5" />
                {updateStreak} week streak
              </span>
            )}
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            {currentWeeklyUpdate ? (
              <>
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {currentWeeklyUpdate.highlight}
                  </p>
                </div>
                <Link href="/founder/leaderboard" className="mt-auto pt-3 inline-block">
                  <Button variant="link" size="sm" className="h-auto p-0">
                    Edit update →
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Share what you shipped, learned, or discovered this week.
                </p>
                <Link href="/founder/leaderboard" className="mt-auto pt-3 inline-block">
                  <Button size="sm">Submit Update</Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Announcements */}
      {recentAnnouncements && recentAnnouncements.length > 0 && (
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Announcements</CardTitle>
            <Megaphone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            <div className="flex-1 space-y-2 overflow-y-auto max-h-[220px]">
              {recentAnnouncements.map((a) => (
                <div key={a._id} className="flex items-start gap-2.5 border px-3 py-2.5">
                  <Avatar className="h-6 w-6 shrink-0 mt-0.5">
                    <AvatarImage src={a.senderImageUrl ?? undefined} />
                    <AvatarFallback className="text-[10px]">
                      {(a.senderName ?? '?')
                        .split(' ')
                        .map((n: string) => n[0])
                        .join('')
                        .toUpperCase()
                        .slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">{a.title}</p>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {new Date(a.sentAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{a.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link href="/founder/announcements" className="mt-auto pt-3 inline-block">
              <Button variant="link" size="sm" className="h-auto p-0">
                View all →
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Integration setup / waiting prompt */}
      {integrationsLoaded && !hasAnyIntegration && (
        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="rounded-full bg-muted p-3">
                <Plug className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">Set up integrations</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Connect Stripe to track revenue automatically, or add the Accelerate ME Tracker to
                  monitor website traffic. Your analytics dashboard will populate once connected.
                </p>
                <div className="mt-3 flex gap-2">
                  <Link href="/founder/integrations">
                    <Button size="sm">Connect Integrations</Button>
                  </Link>
                  <Link href="/founder/analytics">
                    <Button variant="outline" size="sm">
                      View Analytics
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {integrationsLoaded && hasTracker && !trackerHasEvents && (
        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="rounded-full bg-amber-100 p-3">
                <Eye className="h-5 w-5 text-amber-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">Waiting for tracker events</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Your tracker is set up but hasn&apos;t received any events yet. Make sure
                  you&apos;ve added the tracking script to your website and published the changes.
                </p>
                <div className="mt-3 flex gap-2">
                  <Link href="/founder/integrations?tab=tracker">
                    <Button variant="outline" size="sm">
                      View Tracker Setup
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {integrationsLoaded && !hasGithub && (
        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <Github className="h-5 w-5 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-sm font-medium">Track development velocity</p>
                <p className="text-sm text-muted-foreground">
                  Connect GitHub to score commits and PRs on the leaderboard.
                </p>
              </div>
              <Link href="/founder/integrations?tab=github">
                <Button variant="outline" size="sm">
                  Connect GitHub
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Social nudge hidden — social excluded from v1 scoring */}
    </div>
  )
}
