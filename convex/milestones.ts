import { query, mutation } from './functions'
import { internal } from './_generated/api'
import { v } from 'convex/values'
import {
  requireAdminWithPermission,
  requireAdminForCohort,
  requireAdminForStartup,
  requireAuth,
  requireFounder,
  requireStartupAccess,
  getFounderStartupIds,
} from './auth'
import { isUnlocked, milestoneValueAt, withMilestoneSchedule } from './lib/milestoneValue'

/**
 * List milestones for a startup (admin).
 */
export const listByStartup = query({
  args: { startupId: v.id('startups') },
  handler: async (ctx, args) => {
    await requireAdminForStartup(ctx, args.startupId)

    const milestones = await ctx.db
      .query('milestones')
      .withIndex('by_startupId', (q) => q.eq('startupId', args.startupId))
      .collect()

    return milestones.sort((a, b) => b.sortOrder - a.sortOrder)
  },
})

/**
 * List milestones for the current founder's startup.
 */
export const listForFounder = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireFounder(ctx)
    const startupIds = await getFounderStartupIds(ctx, user._id)

    if (startupIds.length === 0) return []

    const milestones = await ctx.db
      .query('milestones')
      .withIndex('by_startupId', (q) => q.eq('startupId', startupIds[0]))
      .collect()

    const now = Date.now()
    return milestones
      .sort((a, b) => b.sortOrder - a.sortOrder)
      .map((m) => withMilestoneSchedule(m, now))
  },
})

/**
 * Get a single milestone by ID for the current founder.
 */
export const getForFounder = query({
  args: { id: v.id('milestones') },
  handler: async (ctx, args) => {
    const user = await requireFounder(ctx)
    const startupIds = await getFounderStartupIds(ctx, user._id)

    const milestone = await ctx.db.get(args.id)
    if (!milestone) return null
    if (!startupIds.includes(milestone.startupId)) return null

    return withMilestoneSchedule(milestone, Date.now())
  },
})

/**
 * List audit trail events for a milestone, enriched with user info.
 */
export const listEvents = query({
  args: { milestoneId: v.id('milestones') },
  handler: async (ctx, args) => {
    await requireAuth(ctx)

    const milestone = await ctx.db.get(args.milestoneId)
    if (!milestone) return []
    await requireStartupAccess(ctx, milestone.startupId)

    const events = await ctx.db
      .query('milestoneEvents')
      .withIndex('by_milestoneId', (q) => q.eq('milestoneId', args.milestoneId))
      .collect()

    const enriched = await Promise.all(
      events.map(async (event) => {
        const user = await ctx.db.get(event.userId)
        let fileUrl: string | null = null
        if (event.planStorageId) {
          fileUrl = await ctx.storage.getUrl(event.planStorageId)
        }
        return {
          ...event,
          userName: user?.fullName ?? user?.email ?? 'Unknown',
          userRole: user?.role,
          fileUrl,
        }
      })
    )

    return enriched.sort((a, b) => a._creationTime - b._creationTime)
  },
})

/**
 * Get a single milestone by ID (admin).
 */
export const getForAdmin = query({
  args: { id: v.id('milestones') },
  handler: async (ctx, args) => {
    const milestone = await ctx.db.get(args.id)
    if (!milestone) return null
    await requireAdminForStartup(ctx, milestone.startupId)

    const startup = await ctx.db.get(milestone.startupId)
    return {
      ...milestone,
      startupName: startup?.name,
      startupSlug: startup?.slug,
      cohortId: startup?.cohortId,
    }
  },
})

/**
 * List all milestones across a cohort (admin), with startup name/slug joined.
 */
export const listByCohort = query({
  args: { cohortId: v.id('cohorts') },
  handler: async (ctx, args) => {
    await requireAdminForCohort(ctx, args.cohortId)

    const startups = await ctx.db
      .query('startups')
      .withIndex('by_cohortId', (q) => q.eq('cohortId', args.cohortId))
      .collect()

    const results = []
    for (const startup of startups) {
      const milestones = await ctx.db
        .query('milestones')
        .withIndex('by_startupId', (q) => q.eq('startupId', startup._id))
        .collect()

      for (const m of milestones) {
        results.push({
          ...m,
          startupName: startup.name,
          startupSlug: startup.slug,
        })
      }
    }

    return results.sort((a, b) => b.sortOrder - a.sortOrder)
  },
})

/**
 * List all submitted milestones across a cohort (admin inbox).
 */
export const listSubmittedByCohort = query({
  args: { cohortId: v.id('cohorts') },
  handler: async (ctx, args) => {
    await requireAdminForCohort(ctx, args.cohortId)

    const startups = await ctx.db
      .query('startups')
      .withIndex('by_cohortId', (q) => q.eq('cohortId', args.cohortId))
      .collect()

    const results = []
    for (const startup of startups) {
      const milestones = await ctx.db
        .query('milestones')
        .withIndex('by_startupId', (q) => q.eq('startupId', startup._id))
        .collect()

      for (const m of milestones) {
        if (m.status !== 'submitted') continue

        // Preferred: the denormalized `lastSubmittedAt` stamped by the
        // submit mutation. Rows predating the denormalization fall back
        // to the most recent `milestoneEvents` row with action 'submitted'
        // — still accurate, just an extra read per unmigrated row. The
        // fallback disappears entirely once backfillMilestoneLastSubmittedAt
        // has been run against the deployment.
        let submittedAt: number
        if (m.lastSubmittedAt !== undefined) {
          submittedAt = m.lastSubmittedAt
        } else {
          const events = await ctx.db
            .query('milestoneEvents')
            .withIndex('by_milestoneId', (q) => q.eq('milestoneId', m._id))
            .collect()
          const latestSubmit = events
            .filter((e) => e.action === 'submitted')
            .sort((a, b) => b._creationTime - a._creationTime)[0]
          submittedAt = latestSubmit?._creationTime ?? m._creationTime
        }

        results.push({
          ...m,
          startupName: startup.name,
          startupSlug: startup.slug,
          submittedAt,
        })
      }
    }

    return results.sort((a, b) => b.submittedAt - a.submittedAt)
  },
})

/**
 * Create a milestone (admin).
 */
export const create = mutation({
  args: {
    startupId: v.id('startups'),
    title: v.string(),
    description: v.string(),
    amount: v.number(),
    status: v.optional(
      v.union(
        v.literal('waiting'),
        v.literal('submitted'),
        v.literal('approved'),
        v.literal('changes_requested')
      )
    ),
    dueDate: v.optional(v.string()),
    sortOrder: v.optional(v.number()),
    requireLink: v.optional(v.boolean()),
    requireFile: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdminForStartup(ctx, args.startupId)

    let sortOrder = args.sortOrder
    if (sortOrder === undefined) {
      const existing = await ctx.db
        .query('milestones')
        .withIndex('by_startupId', (q) => q.eq('startupId', args.startupId))
        .collect()
      sortOrder = existing.length
    }

    const milestoneId = await ctx.db.insert('milestones', {
      startupId: args.startupId,
      title: args.title,
      description: args.description,
      amount: args.amount,
      status: args.status ?? 'waiting',
      approvedAt: args.status === 'approved' ? Date.now() : undefined,
      dueDate: args.dueDate,
      sortOrder,
      requireLink: args.requireLink,
      requireFile: args.requireFile,
    })

    // Notify founders about the new milestone
    const startup = await ctx.db.get(args.startupId)
    if (startup) {
      await ctx.scheduler.runAfter(0, internal.notifications.notifyMilestoneCreated, {
        cohortId: startup.cohortId,
        startupId: args.startupId,
        milestoneTitle: args.title,
        amount: args.amount,
      })
    }

    return milestoneId
  },
})

/**
 * Update a milestone (admin).
 */
export const update = mutation({
  args: {
    id: v.id('milestones'),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    amount: v.optional(v.number()),
    status: v.optional(
      v.union(
        v.literal('waiting'),
        v.literal('submitted'),
        v.literal('approved'),
        v.literal('changes_requested')
      )
    ),
    dueDate: v.optional(v.string()),
    sortOrder: v.optional(v.number()),
    requireLink: v.optional(v.boolean()),
    requireFile: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args
    const milestone = await ctx.db.get(id)
    if (!milestone) throw new Error('Milestone not found')
    await requireAdminForStartup(ctx, milestone.startupId)

    const patch: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        patch[key] = value
      }
    }

    if (updates.status !== undefined) {
      if (updates.status === 'approved' && milestone.status !== 'approved') {
        patch.approvedAt = Date.now()
      } else if (updates.status !== 'approved') {
        patch.approvedAt = undefined
      }
    }

    await ctx.db.patch(id, patch)
  },
})

/**
 * Delete a milestone (admin).
 */
export const remove = mutation({
  args: { id: v.id('milestones') },
  handler: async (ctx, args) => {
    const milestone = await ctx.db.get(args.id)
    if (!milestone) throw new Error('Milestone not found')
    await requireAdminForStartup(ctx, milestone.startupId)

    // Notify founders before deleting
    const startup = await ctx.db.get(milestone.startupId)
    if (startup) {
      await ctx.scheduler.runAfter(0, internal.notifications.notifyMilestoneDeleted, {
        cohortId: startup.cohortId,
        startupId: milestone.startupId,
        milestoneTitle: milestone.title,
      })
    }

    await ctx.db.delete(args.id)
  },
})

/**
 * Approve a submitted milestone (admin). Changes submitted → approved.
 */
export const approve = mutation({
  args: { id: v.id('milestones') },
  handler: async (ctx, args) => {
    const milestone = await ctx.db.get(args.id)
    if (!milestone) throw new Error('Milestone not found')
    if (milestone.status !== 'submitted') {
      throw new Error('Only submitted milestones can be approved')
    }

    const startup = await ctx.db.get(milestone.startupId)
    if (!startup) throw new Error('Startup not found')
    const admin = await requireAdminWithPermission(
      ctx,
      startup.cohortId,
      'approve_milestones',
      startup._id
    )

    const approvedAt = Date.now()
    // Value is fixed by when the approved submission was made (late decay).
    const awardedAmount = milestoneValueAt(milestone, milestone.lastSubmittedAt ?? approvedAt)
    await ctx.db.patch(args.id, { status: 'approved', approvedAt, awardedAmount })

    await ctx.db.insert('milestoneEvents', {
      milestoneId: args.id,
      action: 'approved',
      userId: admin._id,
    })

    // Notify founders of this startup about approval
    const founderProfiles = await ctx.db
      .query('founderProfiles')
      .withIndex('by_startupId', (q) => q.eq('startupId', milestone.startupId))
      .collect()
    for (const fp of founderProfiles) {
      await ctx.scheduler.runAfter(0, internal.notifications.notifyMilestoneStatusChanged, {
        userId: fp.userId,
        milestoneTitle: milestone.title,
        status: 'approved',
      })
    }
  },
})

/**
 * Request changes on a submitted milestone (admin).
 * Sets submitted -> changes_requested with optional comment.
 */
export const requestChanges = mutation({
  args: {
    id: v.id('milestones'),
    adminComment: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const milestone = await ctx.db.get(args.id)
    if (!milestone) throw new Error('Milestone not found')
    if (milestone.status !== 'submitted') {
      throw new Error('Only submitted milestones can have changes requested')
    }

    const startup = await ctx.db.get(milestone.startupId)
    if (!startup) throw new Error('Startup not found')
    const admin = await requireAdminWithPermission(
      ctx,
      startup.cohortId,
      'approve_milestones',
      startup._id
    )

    const comment = args.adminComment?.trim() || undefined

    await ctx.db.patch(args.id, {
      status: 'changes_requested',
      adminComment: comment,
    })

    await ctx.db.insert('milestoneEvents', {
      milestoneId: args.id,
      action: 'changes_requested',
      userId: admin._id,
      comment,
      // Snapshot the evidence that was reviewed
      planLink: milestone.planLink,
      planStorageId: milestone.planStorageId,
      planFileName: milestone.planFileName,
    })

    // Notify founders of this startup about changes requested
    const founderProfiles = await ctx.db
      .query('founderProfiles')
      .withIndex('by_startupId', (q) => q.eq('startupId', milestone.startupId))
      .collect()
    for (const fp of founderProfiles) {
      await ctx.scheduler.runAfter(0, internal.notifications.notifyMilestoneStatusChanged, {
        userId: fp.userId,
        milestoneTitle: milestone.title,
        status: 'changes_requested',
      })
    }
  },
})

/**
 * Submit a milestone (founder). Changes waiting → submitted.
 * Requires at least a plan link or uploaded plan file as evidence.
 */
export const submit = mutation({
  args: {
    id: v.id('milestones'),
    planLink: v.optional(v.string()),
    planStorageId: v.optional(v.id('_storage')),
    planFileName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireFounder(ctx)
    const startupIds = await getFounderStartupIds(ctx, user._id)

    const milestone = await ctx.db.get(args.id)
    if (!milestone) throw new Error('Milestone not found')
    if (!startupIds.includes(milestone.startupId)) {
      throw new Error('Not authorized')
    }
    if (milestone.status !== 'waiting' && milestone.status !== 'changes_requested') {
      throw new Error('Only waiting or changes-requested milestones can be submitted')
    }
    if (!isUnlocked(milestone, Date.now())) {
      throw new Error('This milestone unlocks after its workshop session')
    }

    // Enforce PDF-only for file uploads
    if (args.planFileName && !args.planFileName.toLowerCase().endsWith('.pdf')) {
      throw new Error('Only PDF files are accepted for milestone evidence.')
    }

    const acceptsLink = milestone.requireLink !== false
    const acceptsFile = milestone.requireFile !== false
    const hasLink = !!args.planLink
    const hasFile = !!args.planStorageId

    if (acceptsLink && !acceptsFile && !hasLink) {
      throw new Error('Please provide a plan link')
    } else if (!acceptsLink && acceptsFile && !hasFile) {
      throw new Error('Please upload a plan file')
    } else if (!hasLink && !hasFile) {
      throw new Error('Please provide a plan link or upload a plan file')
    }

    const submittedAt = Date.now()
    await ctx.db.patch(args.id, {
      status: 'submitted',
      planLink: args.planLink,
      planStorageId: args.planStorageId,
      planFileName: args.planFileName,
      lastSubmittedAt: submittedAt,
    })

    await ctx.db.insert('milestoneEvents', {
      milestoneId: args.id,
      action: 'submitted',
      userId: user._id,
      planLink: args.planLink,
      planStorageId: args.planStorageId,
      planFileName: args.planFileName,
    })

    // Notify admins about milestone submission
    const startup = await ctx.db.get(milestone.startupId)
    if (startup) {
      await ctx.scheduler.runAfter(0, internal.notifications.notifyMilestoneSubmitted, {
        cohortId: startup.cohortId,
        startupName: startup.name,
        milestoneTitle: milestone.title,
      })
    }
  },
})

/**
 * Withdraw a submitted milestone (founder). Changes submitted → waiting.
 * Clears the attached evidence so the founder can re-submit with updated files.
 */
export const withdraw = mutation({
  args: { id: v.id('milestones') },
  handler: async (ctx, args) => {
    const user = await requireFounder(ctx)
    const startupIds = await getFounderStartupIds(ctx, user._id)

    const milestone = await ctx.db.get(args.id)
    if (!milestone) throw new Error('Milestone not found')
    if (!startupIds.includes(milestone.startupId)) {
      throw new Error('Not authorized')
    }
    if (milestone.status !== 'submitted') {
      throw new Error('Only submitted milestones can be withdrawn')
    }

    // Snapshot the evidence before clearing it
    await ctx.db.insert('milestoneEvents', {
      milestoneId: args.id,
      action: 'withdrawn',
      userId: user._id,
      planLink: milestone.planLink,
      planStorageId: milestone.planStorageId,
      planFileName: milestone.planFileName,
    })

    await ctx.db.patch(args.id, {
      status: 'waiting',
      planLink: undefined,
      planStorageId: undefined,
      planFileName: undefined,
    })

    // Notify admins about the withdrawal
    const startup = await ctx.db.get(milestone.startupId)
    if (startup) {
      await ctx.scheduler.runAfter(0, internal.notifications.notifyMilestoneWithdrawn, {
        cohortId: startup.cohortId,
        startupName: startup.name,
        milestoneTitle: milestone.title,
      })
    }
  },
})

/**
 * Reorder milestones (admin).
 */
export const reorder = mutation({
  args: { milestoneIds: v.array(v.id('milestones')) },
  handler: async (ctx, args) => {
    const last = args.milestoneIds.length - 1
    for (let i = 0; i < args.milestoneIds.length; i++) {
      const milestone = await ctx.db.get(args.milestoneIds[i])
      if (!milestone) throw new Error('Milestone not found')
      await requireAdminForStartup(ctx, milestone.startupId)
      await ctx.db.patch(args.milestoneIds[i], { sortOrder: last - i })
    }
  },
})

/**
 * Generate a pre-signed upload URL for milestone plan files.
 */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAuth(ctx)
    return await ctx.storage.generateUploadUrl()
  },
})

/**
 * Get a URL for a stored milestone plan file.
 */
export const getFileUrl = query({
  args: { milestoneId: v.id('milestones'), storageId: v.id('_storage') },
  handler: async (ctx, args) => {
    const milestone = await ctx.db.get(args.milestoneId)
    if (!milestone) throw new Error('Milestone not found')
    await requireStartupAccess(ctx, milestone.startupId)
    if (milestone.planStorageId !== args.storageId) {
      throw new Error('File not found on milestone')
    }
    return await ctx.storage.getUrl(args.storageId)
  },
})
