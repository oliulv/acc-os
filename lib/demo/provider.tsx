'use client'

import './allow-functions'
import { ConvexProvider } from 'convex/react'
import { Toaster } from 'sonner'
import { DemoConvexClient, type ActionOverride, type ModuleMap } from './client'
import { seedDemo } from './seed'

import * as adminCohorts from '@/convex/adminCohorts'
import * as adminInvitations from '@/convex/adminInvitations'
import * as adminPermissions from '@/convex/adminPermissions'
import * as adminUsers from '@/convex/adminUsers'
import * as analytics from '@/convex/analytics'
import * as announcements from '@/convex/announcements'
import * as bankDetails from '@/convex/bankDetails'
import * as cohortEvents from '@/convex/cohortEvents'
import * as cohorts from '@/convex/cohorts'
import * as founderInvitations from '@/convex/founderInvitations'
import * as founderOnboarding from '@/convex/founderOnboarding'
import * as founderProfile from '@/convex/founderProfile'
import * as founderStartup from '@/convex/founderStartup'
import * as funding from '@/convex/funding'
import * as integrations from '@/convex/integrations'
import * as invitations from '@/convex/invitations'
import * as invoices from '@/convex/invoices'
import * as leaderboard from '@/convex/leaderboard'
import * as metrics from '@/convex/metrics'
import * as milestoneTemplates from '@/convex/milestoneTemplates'
import * as milestones from '@/convex/milestones'
import * as notificationAdmin from '@/convex/notificationAdmin'
import * as notifications from '@/convex/notifications'
import * as perks from '@/convex/perks'
import * as programme from '@/convex/programme'
import * as resources from '@/convex/resources'
import * as startups from '@/convex/startups'
import * as trackerWebsites from '@/convex/trackerWebsites'
import * as users from '@/convex/users'
import * as weeklyUpdates from '@/convex/weeklyUpdates'
import { api } from '@/convex/_generated/api'

const modules: ModuleMap = {
  adminCohorts,
  adminInvitations,
  adminPermissions,
  adminUsers,
  analytics,
  announcements,
  bankDetails,
  cohortEvents,
  cohorts,
  founderInvitations,
  founderOnboarding,
  founderProfile,
  founderStartup,
  funding,
  integrations,
  invitations,
  invoices,
  leaderboard,
  metrics,
  milestoneTemplates,
  milestones,
  notificationAdmin,
  notifications,
  perks,
  programme,
  resources,
  startups,
  trackerWebsites,
  users,
  weeklyUpdates,
}

// Actions that would call third parties are simulated locally.
const overrides: Record<string, ActionOverride> = {
  'integrations:connectStripe': async (ctx) => {
    const startupId = await ctx.runQuery(api.integrations.getFounderStartupId)
    await ctx.runMutation(api.integrations.storeStripeConnection, {
      startupId,
      accessToken: 'demo',
      accountId: 'acct_demo',
      accountName: 'Demo Stripe account',
    })
  },
  'ai:extractInvoiceData': async () => ({
    vendorNames: 'Amazon Web Services',
    description: 'Cloud hosting',
    invoiceDate: new Date().toISOString().slice(0, 10),
    invoiceCurrency: 'GBP',
    totalAmountOriginal: 120,
    receiptCurrencies: ['GBP'],
    receiptAmountsOriginal: [120],
    totalAmountGbp: 120,
    receiptAmountsGbp: [120],
    receiptTotalGbp: 120,
    currencyConverted: false,
    unconvertedCurrencies: [],
    amountMismatch: false,
  }),
  'perks:redeemSupabase': async (ctx, args) => {
    await ctx.runMutation(api.perks.claim, { perkId: args.perkId })
    return { code: 'DEMO-SUPA-2026', link: 'https://supabase.com', expiresAt: '' }
  },
  'metrics:syncMetricsForStartup': async () => null,
}

let client: DemoConvexClient | null = null

function getClient() {
  if (!client) {
    client = new DemoConvexClient(modules, overrides, seedDemo)
    installUploadShim(client)
  }
  return client
}

export function resetDemo() {
  getClient().reset()
}

/** Routes the upload forms' `fetch(uploadUrl, { body: file })` to the demo store. */
function installUploadShim(demo: DemoConvexClient) {
  const realFetch = window.fetch.bind(window)
  const demoFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url.startsWith('demo-storage:')) {
      const storageId = await demo.upload((init?.body as Blob) ?? new Blob())
      return new Response(JSON.stringify({ storageId }), {
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return realFetch(input, init)
  }
  window.fetch = Object.assign(demoFetch, realFetch) as typeof fetch
}

export function DemoConvexProvider({ children }: { children: React.ReactNode }) {
  if (typeof window === 'undefined') return null
  return (
    <ConvexProvider client={getClient() as never}>
      {children}
      <Toaster position="top-right" richColors />
    </ConvexProvider>
  )
}
