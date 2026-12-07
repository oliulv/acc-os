'use client'

import Link from 'next/link'
import { useMutation, useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Flame, Megaphone, X } from 'lucide-react'

/**
 * Site-wide banners at the top of every founder page:
 * - unread announcements (dismiss marks them read)
 * - weekly update due today, if this week's update hasn't been submitted
 */
export function FounderBanners() {
  const unread = useQuery(api.programme.unreadAnnouncements)
  const overview = useQuery(api.programme.overview)
  const markRead = useMutation(api.programme.markAnnouncementsRead)

  const latest = unread?.unread[0]
  const updateDue = overview?.weeklyUpdate.isDueToday

  if (!latest && !updateDue) return null

  return (
    <div className="space-y-2 mb-6">
      {updateDue && overview && (
        <div className="flex flex-wrap items-center gap-3 border border-orange-300 bg-orange-50 px-4 py-2.5 text-sm">
          <Flame className="h-4 w-4 shrink-0 text-orange-600" />
          <p className="flex-1 min-w-0">
            <span className="font-medium">Your weekly update is due today</span>
            <span className="text-muted-foreground">
              {' '}
              — closes{' '}
              {new Date(overview.weeklyUpdate.deadline).toLocaleString('en-GB', {
                weekday: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
              .{' '}
              {overview.weeklyUpdate.streak > 0
                ? `Keep your ${overview.weeklyUpdate.streak}-week streak — streaks boost your leaderboard score.`
                : 'Every consecutive week adds a streak bonus to your leaderboard score.'}
            </span>
          </p>
          <Link
            href="/founder/leaderboard"
            className="bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            Submit update
          </Link>
        </div>
      )}
      {latest && (
        <div className="flex items-center gap-3 border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm">
          <Megaphone className="h-4 w-4 shrink-0 text-blue-600" />
          <p className="flex-1 min-w-0 truncate">
            <span className="font-medium">{latest.title}</span>
            {unread && unread.unread.length > 1 && (
              <span className="text-muted-foreground"> · +{unread.unread.length - 1} more</span>
            )}
          </p>
          <Link
            href="/founder/announcements"
            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            Read
          </Link>
          <button
            aria-label="Dismiss"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => markRead({ announcementIds: [latest._id] })}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}

/** Marks a section's announcements as read when the founder visits it. */
export function useMarkSectionRead(section: string) {
  const unread = useQuery(api.programme.unreadAnnouncements)
  const markRead = useMutation(api.programme.markAnnouncementsRead)
  const hasUnread = unread?.sections.includes(section) ?? false
  return { hasUnread, markRead: () => markRead({ section }) }
}
