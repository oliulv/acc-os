import { query, mutation } from './functions'
import { v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { QueryCtx } from './functions'
import { requireAdminForCohort, requireAuth, requireFounder, getFounderStartupIds } from './auth'
import { getActiveWeekOf } from './lib/dateUtils'
import { computeStreak } from './lib/streak'
import { categorizeStartup } from './lib/startupCategories'

/**
 * Programme features: onboarding check-in, Demo Day countdown, workshop
 * attendance, alumni directory and announcement read state.
 */

async function founderContext(ctx: QueryCtx) {
  const user = await requireFounder(ctx)
  const founderProfile = await ctx.db
    .query('founderProfiles')
    .withIndex('by_userId', (q) => q.eq('userId', user._id))
    .first()
  if (!founderProfile) return null
  const startup = await ctx.db.get(founderProfile.startupId)
  if (!startup) return null
  const cohort = await ctx.db.get(startup.cohortId)
  if (!cohort) return null
  return { user, founderProfile, startup, cohort }
}

// ── Check-in ─────────────────────────────────────────────────────────

/**
 * The founder "Check-In": five onboarding tasks shown on the dashboard until
 * all are done. Account setup and personal/startup info come from the
 * onboarding flow; the rest are confirmed by the founder.
 */
export const checkIn = query({
  args: {},
  handler: async (ctx) => {
    const fc = await founderContext(ctx)
    if (!fc) return null
    const { founderProfile, startup, cohort } = fc
    const startupProfile = await ctx.db
      .query('startupProfiles')
      .withIndex('by_startupId', (q) => q.eq('startupId', startup._id))
      .first()

    const personalDone = !!(founderProfile.phone && founderProfile.city)
    const startupDone = !!(startupProfile?.oneLiner && startupProfile?.description)

    const tasks = [
      {
        key: 'account',
        title: 'Set up your account',
        description: 'Sign in to the AME Portal.',
        done: true,
      },
      {
        key: 'personal',
        title: 'Add your personal information',
        description: 'Contact details and address so we can reach you.',
        done: personalDone,
        href: '/founder/settings',
      },
      {
        key: 'startup',
        title: 'Complete your startup profile',
        description: 'What you do and the business-type questions for fair scoring.',
        done: startupDone && !!startup.businessCategory,
        href: '/founder/settings',
      },
      {
        key: 'kickoff',
        title: 'Sign up for Kickoff Drinks',
        description: 'Register on Luma for the introduction drinks.',
        done: !!founderProfile.kickoffRegisteredAt,
        href: cohort.kickoffLumaUrl,
        confirmable: true,
      },
      {
        key: 'startupSchool',
        title: 'Enrol in YC Startup School',
        description: 'Sign up for the free YC Startup School course.',
        done: !!founderProfile.startupSchoolEnrolledAt,
        href: cohort.startupSchoolUrl ?? 'https://www.startupschool.org',
        confirmable: true,
      },
    ]

    return {
      tasks,
      completed: tasks.filter((t) => t.done).length,
      total: tasks.length,
    }
  },
})

export const confirmCheckInTask = mutation({
  args: { task: v.union(v.literal('kickoff'), v.literal('startupSchool')), done: v.boolean() },
  handler: async (ctx, args) => {
    const fc = await founderContext(ctx)
    if (!fc) throw new Error('Founder profile not found')
    const value = args.done ? new Date().toISOString() : undefined
    await ctx.db.patch(
      fc.founderProfile._id,
      args.task === 'kickoff' ? { kickoffRegisteredAt: value } : { startupSchoolEnrolledAt: value }
    )
  },
})

/** Save the onboarding business-type answers and derive the category. */
export const saveCategoryAnswers = mutation({
  args: { answers: v.record(v.string(), v.string()) },
  handler: async (ctx, args) => {
    const user = await requireFounder(ctx)
    const startupIds = await getFounderStartupIds(ctx, user._id)
    if (startupIds.length === 0) throw new Error('No startup found')
    const businessCategory = categorizeStartup(args.answers)
    await ctx.db.patch(startupIds[0], { categoryAnswers: args.answers, businessCategory })
    return businessCategory
  },
})

// ── Programme overview (countdown, current week, reminders) ──────────

export const overview = query({
  args: {},
  handler: async (ctx) => {
    const fc = await founderContext(ctx)
    if (!fc) return null
    const { startup, cohort } = fc
    const now = new Date()

    const events = (
      await ctx.db
        .query('cohortEvents')
        .withIndex('by_cohortId', (q) => q.eq('cohortId', cohort._id))
        .collect()
    ).filter((e) => e.isActive)
    const demoDay = cohort.demoDayAt ?? events.find((e) => /demo day/i.test(e.title))?.date ?? null

    const workshops = events
      .filter((e) => e.kind === 'workshop')
      .sort((a, b) => a.date.localeCompare(b.date))
    const pastWorkshops = workshops.filter((e) => e.date <= now.toISOString())
    const currentWeek = pastWorkshops.at(-1)?.weekNumber ?? 0

    const weekOf = getActiveWeekOf(now)
    const updates = await ctx.db
      .query('weeklyUpdates')
      .withIndex('by_startupId', (q) => q.eq('startupId', startup._id))
      .collect()
    const submittedThisWeek = updates.some((u) => u.weekOf === weekOf)
    // Weekly update deadline: Monday 09:00 UTC following the active week.
    const updateDeadline = new Date(weekOf + 'T00:00:00.000Z')
    updateDeadline.setUTCDate(updateDeadline.getUTCDate() + 7)
    updateDeadline.setUTCHours(9, 0, 0, 0)
    const msToDeadline = updateDeadline.getTime() - now.getTime()

    return {
      cohortLabel: cohort.label,
      demoDayAt: demoDay,
      currentWeek,
      totalWorkshops: workshops.length,
      weeklyUpdate: {
        submittedThisWeek,
        deadline: updateDeadline.toISOString(),
        // Due day = the final 24 hours before the deadline.
        isDueToday: !submittedThisWeek && msToDeadline > 0 && msToDeadline <= 24 * 3600_000,
        streak: computeStreak(updates, now),
      },
    }
  },
})

// ── Attendance ───────────────────────────────────────────────────────

async function cohortAttendance(ctx: QueryCtx, cohortId: Id<'cohorts'>) {
  const now = new Date().toISOString()
  const events = (
    await ctx.db
      .query('cohortEvents')
      .withIndex('by_cohortId', (q) => q.eq('cohortId', cohortId))
      .collect()
  )
    .filter((e) => e.isActive)
    .sort((a, b) => a.date.localeCompare(b.date))
  const pastEvents = events.filter((e) => e.date <= now)

  const startups = await ctx.db
    .query('startups')
    .withIndex('by_cohortId', (q) => q.eq('cohortId', cohortId))
    .collect()

  const founders: Array<{
    userId: Id<'users'>
    fullName: string
    startupId: Id<'startups'>
    startupName: string
  }> = []
  for (const startup of startups) {
    const profiles = await ctx.db
      .query('founderProfiles')
      .withIndex('by_startupId', (q) => q.eq('startupId', startup._id))
      .collect()
    for (const p of profiles) {
      founders.push({
        userId: p.userId,
        fullName: p.fullName,
        startupId: startup._id,
        startupName: startup.name,
      })
    }
  }

  const records: Doc<'attendance'>[] = []
  for (const event of pastEvents) {
    const rows = await ctx.db
      .query('attendance')
      .withIndex('by_eventId', (q) => q.eq('eventId', event._id))
      .collect()
    records.push(...rows)
  }
  const attended = new Set(records.map((r) => `${r.eventId}:${r.userId}`))

  const rows = founders.map((f) => {
    const attendedCount = pastEvents.filter((e) => attended.has(`${e._id}:${f.userId}`)).length
    return {
      ...f,
      attendedCount,
      rate: pastEvents.length > 0 ? attendedCount / pastEvents.length : 0,
      byEvent: Object.fromEntries(
        pastEvents.map((e) => [e._id, attended.has(`${e._id}:${f.userId}`)])
      ) as Record<string, boolean>,
    }
  })

  return {
    events: events.map((e) => ({
      _id: e._id,
      title: e.title,
      date: e.date,
      kind: e.kind ?? 'attendance',
      weekNumber: e.weekNumber,
      isPast: e.date <= now,
      attendedCount: records.filter((r) => r.eventId === e._id).length,
    })),
    founders: rows.sort((a, b) => b.rate - a.rate || a.fullName.localeCompare(b.fullName)),
    totalFounders: founders.length,
  }
}

/** Founder view: own record plus cohort-wide attendance. */
export const attendanceForFounder = query({
  args: {},
  handler: async (ctx) => {
    const fc = await founderContext(ctx)
    if (!fc) return null
    const result = await cohortAttendance(ctx, fc.cohort._id)
    return { ...result, myUserId: fc.user._id }
  },
})

export const attendanceForAdmin = query({
  args: { cohortId: v.id('cohorts') },
  handler: async (ctx, args) => {
    await requireAdminForCohort(ctx, args.cohortId)
    return await cohortAttendance(ctx, args.cohortId)
  },
})

export const setAttendance = mutation({
  args: { eventId: v.id('cohortEvents'), userId: v.id('users'), attended: v.boolean() },
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId)
    if (!event) throw new Error('Event not found')
    const admin = await requireAdminForCohort(ctx, event.cohortId)
    const existing = await ctx.db
      .query('attendance')
      .withIndex('by_eventId_userId', (q) =>
        q.eq('eventId', args.eventId).eq('userId', args.userId)
      )
      .unique()
    if (!args.attended) {
      if (existing) await ctx.db.delete(existing._id)
      return
    }
    if (existing) return
    const profile = await ctx.db
      .query('founderProfiles')
      .withIndex('by_userId', (q) => q.eq('userId', args.userId))
      .first()
    if (!profile) throw new Error('Founder not found')
    await ctx.db.insert('attendance', {
      eventId: args.eventId,
      userId: args.userId,
      startupId: profile.startupId,
      checkedInAt: new Date().toISOString(),
      checkedInByUserId: admin._id,
    })
  },
})

// ── Alumni ───────────────────────────────────────────────────────────

const STOP_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'in', 'of', 'to', 'who', 'with'])

/** Ranks alumni by token overlap across name, company, sector, tags, bio. */
export function rankAlumni(alumni: Doc<'alumni'>[], query: string, context?: string) {
  const tokenize = (text: string) =>
    text
      .toLowerCase()
      .split(/[^a-z0-9+]+/)
      .filter((t) => t.length > 1 && !STOP_WORDS.has(t))
  const queryTokens = tokenize(query)
  const contextTokens = context ? tokenize(context) : []
  const scored = alumni.map((a) => {
    const fields: Array<[string, number]> = [
      [a.fullName, 3],
      [a.company, 3],
      [a.sector ?? '', 2],
      [(a.tags ?? []).join(' '), 2],
      [a.role ?? '', 1],
      [a.description ?? '', 1],
      [a.location ?? '', 1],
    ]
    let score = 0
    for (const [text, weight] of fields) {
      const tokens = tokenize(text)
      for (const q of queryTokens) {
        if (tokens.some((t) => t === q)) score += weight * 2
        else if (tokens.some((t) => t.startsWith(q) || q.startsWith(t))) score += weight
      }
      for (const c of contextTokens) if (tokens.includes(c)) score += weight * 0.25
    }
    return { alumnus: a, score }
  })
  return scored
    .filter((s) => queryTokens.length === 0 || s.score > 0)
    .sort((a, b) => b.score - a.score || (b.alumnus.year ?? 0) - (a.alumnus.year ?? 0))
}

export const searchAlumni = query({
  args: { query: v.string(), relevantToMe: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await requireAuth(ctx)
    const alumni = await ctx.db.query('alumni').collect()
    let context: string | undefined
    if (args.relevantToMe) {
      const fc = await founderContext(ctx)
      if (fc) {
        const profile = await ctx.db
          .query('startupProfiles')
          .withIndex('by_startupId', (q) => q.eq('startupId', fc.startup._id))
          .first()
        context = [profile?.industry, profile?.oneLiner, fc.startup.sector].join(' ')
      }
    }
    const ranked = rankAlumni(alumni, args.query, context)
    return {
      total: alumni.length,
      results: ranked.map((r) => ({ ...r.alumnus, relevance: r.score })),
    }
  },
})

// ── Announcement read state ──────────────────────────────────────────

/** Unread announcements (for the banner) and which portal sections changed. */
export const unreadAnnouncements = query({
  args: {},
  handler: async (ctx) => {
    const fc = await founderContext(ctx)
    if (!fc) return { unread: [], sections: [] as string[] }
    const announcements = await ctx.db
      .query('announcements')
      .withIndex('by_cohortId', (q) => q.eq('cohortId', fc.cohort._id))
      .collect()
    const reads = await ctx.db
      .query('announcementReads')
      .withIndex('by_userId', (q) => q.eq('userId', fc.user._id))
      .collect()
    const readIds = new Set(reads.map((r) => r.announcementId))
    const unread = announcements
      .filter((a) => !readIds.has(a._id))
      .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
    return {
      unread: unread.map((a) => ({ _id: a._id, title: a.title, section: a.section })),
      sections: [...new Set(unread.map((a) => a.section).filter((s): s is string => !!s))],
    }
  },
})

export const markAnnouncementsRead = mutation({
  args: {
    announcementIds: v.optional(v.array(v.id('announcements'))),
    section: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const fc = await founderContext(ctx)
    if (!fc) return
    let targets = args.announcementIds
    if (!targets) {
      const all = await ctx.db
        .query('announcements')
        .withIndex('by_cohortId', (q) => q.eq('cohortId', fc.cohort._id))
        .collect()
      targets = all.filter((a) => !args.section || a.section === args.section).map((a) => a._id)
    }
    for (const announcementId of targets) {
      const existing = await ctx.db
        .query('announcementReads')
        .withIndex('by_userId_announcementId', (q) =>
          q.eq('userId', fc.user._id).eq('announcementId', announcementId)
        )
        .unique()
      if (!existing) {
        await ctx.db.insert('announcementReads', {
          userId: fc.user._id,
          announcementId,
          readAt: new Date().toISOString(),
        })
      }
    }
  },
})
