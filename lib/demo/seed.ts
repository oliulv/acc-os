import type { DemoDatabase } from './db'
import { DEMO_CLERK_IDS } from './session'
import { ukNinePm } from '@/convex/lib/milestoneValue'
import { getMonday } from '@/convex/lib/dateUtils'

/**
 * Seed data for the offline demo. Dates are generated relative to "today" so
 * the programme is always mid-flight: a few workshops behind, the current
 * week's milestone open, and later weeks still locked.
 */

const DAY = 24 * 60 * 60 * 1000

/** The Thursday on or before `date`, shifted by `weeks`. */
function thursday(date: Date, weeks: number): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const back = (d.getUTCDay() - 4 + 7) % 7
  d.setUTCDate(d.getUTCDate() - back + weeks * 7)
  return d.toISOString().slice(0, 10)
}

const WORKSHOPS: Array<{
  title: string
  speaker: string
  milestone: string
  description: string
  decays: boolean
  deck: boolean
  note?: string
}> = [
  {
    title: 'Programme Plan & Goal Setting',
    speaker: 'Accelerate ME team',
    milestone: 'Your 12-week plan',
    description:
      'Write a one-page plan: the single outcome you want by Demo Day, three measurable goals, and what you will stop doing to get there. Attach the doc.',
    decays: true,
    deck: true,
  },
  {
    title: 'Finding a Problem Worth Solving',
    speaker: 'Priya Desai, Founder @ Ledgerly',
    milestone: 'Problem statement',
    description:
      'Define the problem, who has it, how they solve it today and why that falls short. Include evidence (quotes, data) — no assumptions.',
    decays: true,
    deck: true,
  },
  {
    title: 'Customer Interviews That Work',
    speaker: 'Tom Hale, Partner @ Northern Angels',
    milestone: '10 customer interviews',
    description:
      'Run 10 interviews using the Mom Test approach. Submit your notes and a summary of what you learned and what changed.',
    decays: true,
    deck: false,
    note: "The speaker's deck is confidential. Steer: book interviews before you feel ready, ask about past behaviour (not hypotheticals), and log every quote verbatim. Bring your notes template to office hours if you are stuck.",
  },
  {
    title: 'Positioning & Messaging',
    speaker: 'Sara Okafor, CMO @ Brightwave',
    milestone: 'Positioning one-pager',
    description:
      'Using your interview evidence, write your positioning: target customer, category, key benefit and proof. Test the headline with 3 customers.',
    decays: true,
    deck: true,
  },
  {
    title: 'Channels & Distribution',
    speaker: 'Dan Whitlock, Growth @ Monzo',
    milestone: 'Channel experiment',
    description:
      'Pick one acquisition channel, run a one-week experiment and report results: spend, reach, conversions and what you will do next.',
    decays: true,
    deck: true,
  },
  {
    title: 'Pricing Your Product',
    speaker: 'Accelerate ME team',
    milestone: 'Pricing model',
    description:
      'Propose your pricing with reasoning (value, competitors, willingness to pay). Include at least 3 pricing conversations with prospects.',
    decays: true,
    deck: true,
  },
  {
    title: 'Sales Foundations',
    speaker: 'Hannah Price, VP Sales @ Peak',
    milestone: 'Sales pipeline',
    description:
      'Build a pipeline of 20 qualified prospects with stage, next step and date. Attach a screenshot or export of your CRM.',
    decays: false,
    deck: false,
    note: 'Deck not shareable (contains client data). Steer: qualify on budget, authority, need and timing; one owner and one next step per deal; review the pipeline weekly.',
  },
  {
    title: 'Closing Your First Customers',
    speaker: 'Marcus Lee, Founder @ Stackly',
    milestone: 'First paying customer',
    description:
      'Close a paying customer or signed LOI. Submit proof (invoice, contract or LOI) and what you learned from the deal.',
    decays: false,
    deck: true,
  },
  {
    title: 'Metrics & Unit Economics',
    speaker: 'Accelerate ME team',
    milestone: 'Metrics dashboard',
    description:
      'Set up a simple dashboard with the metrics for your business category and your CAC / LTV estimate. Share the link.',
    decays: true,
    deck: true,
  },
  {
    title: 'Pitching & Fundraising',
    speaker: 'Olivia Grant, Investor @ Seedcamp',
    milestone: 'Demo Day pitch',
    description:
      'Submit your 3-minute Demo Day pitch deck and a recording of you presenting it. The story should use the evidence from every previous week.',
    decays: true,
    deck: true,
  },
]

const STARTUPS = [
  {
    name: 'Northstar',
    sector: 'SaaS',
    category: 'saas',
    oneLiner: 'Inventory forecasting for independent retailers',
  },
  {
    name: 'Orbit Labs',
    sector: 'Marketplace',
    category: 'marketplace',
    oneLiner: 'Freelance lab-time marketplace for biotech',
  },
  {
    name: 'Bloom',
    sector: 'Consumer',
    category: 'consumer',
    oneLiner: 'Habit app for new parents',
  },
  {
    name: 'Relay',
    sector: 'Services',
    category: 'services',
    oneLiner: 'Fractional RevOps for seed-stage startups',
  },
  {
    name: 'Fieldwork',
    sector: 'Hardware',
    category: 'hardware',
    oneLiner: 'Soil sensors for small farms',
  },
  {
    name: 'Quanta',
    sector: 'Deep Tech',
    category: 'deeptech',
    oneLiner: 'Low-power edge AI chips',
  },
  { name: 'Tandem', sector: 'SaaS', category: 'saas', oneLiner: 'Shift scheduling for care homes' },
  {
    name: 'Larder',
    sector: 'Marketplace',
    category: 'marketplace',
    oneLiner: 'Surplus food from restaurants to locals',
  },
] as const

const FOUNDER_NAMES = [
  'Alex Morgan',
  'Maya Chen',
  'Leo Hart',
  'Amara Osei',
  'Ben Carter',
  'Isla Murray',
  'Ravi Patel',
  'Zoe Adams',
  'Sam Rivers',
  'Nadia Khan',
  'Owen Price',
  'Ella Ward',
]

const ALUMNI: Array<[string, string, string, string, string, string[], string, number]> = [
  [
    'Hannah Price',
    'Peak',
    'CEO',
    'SaaS',
    'Sales analytics for mid-market B2B teams; scaled to £2M ARR.',
    ['b2b', 'sales', 'saas', 'fundraising'],
    'Manchester',
    2021,
  ],
  [
    'Marcus Lee',
    'Stackly',
    'Founder',
    'SaaS',
    'Developer tooling startup; acquired 2024.',
    ['devtools', 'b2b', 'exit', 'engineering'],
    'London',
    2020,
  ],
  [
    'Priya Desai',
    'Ledgerly',
    'Co-founder & CEO',
    'FinTech',
    'Bookkeeping automation for small businesses.',
    ['fintech', 'smb', 'accounting', 'seed'],
    'Manchester',
    2022,
  ],
  [
    'Tom Okafor',
    'GreenCrate',
    'Founder',
    'Marketplace',
    'Reusable packaging marketplace for retailers.',
    ['marketplace', 'sustainability', 'retail', 'logistics'],
    'Leeds',
    2022,
  ],
  [
    'Grace Liu',
    'Cuddle',
    'CEO',
    'Consumer',
    'Sleep app for babies with 400k downloads.',
    ['consumer', 'parenting', 'mobile', 'subscription'],
    'London',
    2021,
  ],
  [
    'James Whitfield',
    'AgriSense',
    'CTO',
    'Hardware',
    'IoT sensors for precision agriculture.',
    ['hardware', 'iot', 'agritech', 'manufacturing'],
    'Liverpool',
    2020,
  ],
  [
    'Sofia Rossi',
    'Plato Health',
    'Founder',
    'HealthTech',
    'Digital physiotherapy for NHS trusts.',
    ['healthtech', 'nhs', 'b2b', 'regulation'],
    'Manchester',
    2023,
  ],
  [
    'Daniel Kim',
    'Shiftly',
    'CEO',
    'SaaS',
    'Rota software for hospitality; 1,200 venues.',
    ['saas', 'hospitality', 'scheduling', 'smb'],
    'Manchester',
    2023,
  ],
  [
    'Aisha Bello',
    'Forma',
    'Founder',
    'Services',
    'Brand and design studio for early-stage startups.',
    ['agency', 'services', 'design', 'branding'],
    'Salford',
    2021,
  ],
  [
    'Ollie Turner',
    'Voltaic',
    'Co-founder',
    'Deep Tech',
    'Solid-state battery research spun out of UoM.',
    ['deeptech', 'energy', 'research', 'grants'],
    'Manchester',
    2022,
  ],
  [
    'Chloe Martin',
    'Tasty Loop',
    'CEO',
    'Marketplace',
    'Home-cooked meal marketplace; raised £1.2M seed.',
    ['marketplace', 'food', 'consumer', 'fundraising'],
    'Bristol',
    2023,
  ],
  [
    'Ethan Brooks',
    'Clearpath',
    'Founder',
    'SaaS',
    'Compliance automation for construction firms.',
    ['saas', 'construction', 'compliance', 'b2b'],
    'Sheffield',
    2024,
  ],
  [
    'Mia Johnson',
    'Rally',
    'Founder',
    'Consumer',
    'Social fitness app for running clubs.',
    ['consumer', 'fitness', 'community', 'mobile'],
    'Manchester',
    2024,
  ],
  [
    'Noah Fischer',
    'DataNest',
    'CTO',
    'Data Infrastructure',
    'Data pipeline automation for analytics teams.',
    ['data', 'infrastructure', 'b2b', 'engineering'],
    'London',
    2020,
  ],
  [
    'Layla Hassan',
    'Kinship Care',
    'CEO',
    'HealthTech',
    'Care-home staffing marketplace.',
    ['healthtech', 'marketplace', 'care', 'staffing'],
    'Manchester',
    2022,
  ],
  [
    'Ryan O’Connor',
    'Pitchside',
    'Founder',
    'Consumer',
    'Grassroots football booking platform.',
    ['sports', 'consumer', 'bookings', 'community'],
    'Manchester',
    2021,
  ],
]

export function seedDemo(db: DemoDatabase) {
  const now = Date.now()
  const today = new Date(now)
  const t = (offsetDays: number) => now + offsetDays * DAY
  const insert = (table: string, fields: Record<string, unknown>, at = t(-90)) =>
    db.insertAt(table, fields, at)

  // ── Users ────────────────────────────────────────────────────────
  const adminId = insert('users', {
    clerkId: DEMO_CLERK_IDS.admin,
    role: 'super_admin',
    email: 'jordan@accelerateme.test',
    fullName: 'Jordan Ellis',
  })
  const founderUserIds = FOUNDER_NAMES.map((name, i) =>
    insert('users', {
      clerkId: i === 0 ? DEMO_CLERK_IDS.founder : `demo_founder_${i}`,
      role: 'founder',
      email: `${name.split(' ')[0].toLowerCase()}@example.test`,
      fullName: name,
    })
  )

  // ── Programme schedule ───────────────────────────────────────────
  // Week 1 workshop was 3 Thursdays ago, so this is week 4 of 10.
  const firstWorkshop = thursday(today, -3)
  const kickoffDate = new Date(new Date(firstWorkshop).getTime() - 7 * DAY)
  const demoDay = new Date(new Date(firstWorkshop).getTime() + 11 * 7 * DAY)
  demoDay.setUTCHours(17, 0, 0, 0)

  const cohortId = insert('cohorts', {
    name: 'Cohort 13',
    slug: 'autumn-2026',
    yearStart: 2026,
    yearEnd: 2027,
    label: 'Autumn 2026',
    isActive: true,
    fundingBudget: 120000,
    baseFunding: 5000,
    demoDayAt: demoDay.toISOString(),
    kickoffLumaUrl: 'https://lu.ma/ame-kickoff-drinks',
    startupSchoolUrl: 'https://www.startupschool.org',
  })
  insert('adminCohorts', { userId: adminId, cohortId })

  const eventIds: string[] = []
  const attendanceEvents: Array<{ id: string; date: string }> = []
  const addEvent = (fields: Record<string, unknown>) => {
    const id = insert('cohortEvents', {
      cohortId,
      lumaEmbedUrl: 'https://lu.ma/ame-autumn-2026',
      isActive: true,
      sortOrder: eventIds.length,
      ...fields,
    })
    eventIds.push(id)
    return id
  }

  const kickoffId = addEvent({
    title: 'Kickoff Drinks',
    description: 'Meet the cohort, mentors and programme team. Attendance only — no milestone.',
    date: new Date(kickoffDate.getTime() + 18 * 3600_000).toISOString(),
    kind: 'attendance',
    lumaEmbedUrl: 'https://lu.ma/ame-kickoff-drinks',
  })
  attendanceEvents.push({ id: kickoffId, date: kickoffDate.toISOString() })

  // Equal value every week: total baseline split across 10 milestones.
  const milestoneAmount = 500
  const templateIds: string[] = []
  const workshopMeta: Array<{ eventId: string; unlocksAt: string; date: string }> = []

  WORKSHOPS.forEach((w, i) => {
    const date = thursday(today, i - 3)
    const startsAt = new Date(ukNinePm(date)).getTime() - 3 * 3600_000 // 18:00 UK
    const eventId = addEvent({
      title: `Week ${i + 1}: ${w.title}`,
      description: `Thursday workshop with ${w.speaker}. Unlocks the Week ${i + 1} milestone at 9pm.`,
      date: new Date(startsAt).toISOString(),
      kind: 'workshop',
      weekNumber: i + 1,
      materialsNote: w.note,
    })
    const unlocksAt = ukNinePm(date)
    workshopMeta.push({ eventId, unlocksAt, date })
    if (startsAt < now) attendanceEvents.push({ id: eventId, date })

    if (i === 3) {
      // London trip sits between weeks 4 and 5 — attendance only.
      const tripDate = new Date(new Date(date).getTime() + 2 * DAY + 9 * 3600_000)
      addEvent({
        title: 'London Trip',
        description: 'Investor and corporate visits in London. Attendance only — no milestone.',
        date: tripDate.toISOString(),
        kind: 'attendance',
      })
    }

    templateIds.push(
      insert('milestoneTemplates', {
        cohortId,
        title: `Week ${i + 1}: ${w.milestone}`,
        description: w.description,
        amount: milestoneAmount,
        sortOrder: i,
        isActive: true,
        requireLink: true,
        requireFile: true,
        workshopEventId: eventId,
        weekNumber: i + 1,
        unlocksAt,
        decays: w.decays,
      })
    )

    if (w.deck) {
      insert('resources', {
        title: `Week ${i + 1} slides: ${w.title}`,
        category: 'other_reading',
        topic: 'Workshop Materials',
        description: `Slide deck from ${w.speaker}.`,
        url: `https://example.com/ame/workshops/week-${i + 1}.pdf`,
        eventId,
        isActive: startsAt < now,
        sortOrder: i,
      })
    }
  })

  addEvent({
    title: "Dragons' Den",
    description: 'Practice pitch to a panel of investors. Attendance only — no milestone.',
    date: new Date(new Date(thursday(today, 7)).getTime() + 5 * DAY + 14 * 3600_000).toISOString(),
    kind: 'attendance',
  })
  addEvent({
    title: 'Demo Day',
    description: 'Pitch to investors, press and the Manchester ecosystem.',
    date: demoDay.toISOString(),
    kind: 'attendance',
  })

  // ── Startups ─────────────────────────────────────────────────────
  const startupIds: string[] = []
  STARTUPS.forEach((s, i) => {
    const isDemoStartup = i === 0
    const startupId = insert('startups', {
      cohortId,
      name: s.name,
      slug: s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      sector: s.sector,
      stage: 'Pre-Seed',
      onboardingStatus: isDemoStartup ? 'pending' : 'completed',
      businessCategory: isDemoStartup ? undefined : s.category,
    })
    startupIds.push(startupId)
    insert('startupProfiles', {
      startupId,
      ...(isDemoStartup
        ? {}
        : {
            oneLiner: s.oneLiner,
            description: `${s.name}: ${s.oneLiner}.`,
            industry: s.sector,
            location: 'Manchester, UK',
          }),
    })

    const founders = isDemoStartup ? [0, 8] : [i, i + 8].filter((n) => n < FOUNDER_NAMES.length)
    for (const f of founders.slice(0, i < 4 ? 2 : 1)) {
      const name = FOUNDER_NAMES[f]
      insert('founderProfiles', {
        userId: founderUserIds[f],
        startupId,
        fullName: name,
        personalEmail: `${name.split(' ')[0].toLowerCase()}@example.test`,
        ...(isDemoStartup && f === 0
          ? {}
          : { phone: '+44 7700 900000', city: 'Manchester', country: 'United Kingdom' }),
        onboardingStatus: isDemoStartup && f === 0 ? 'pending' : 'completed',
        kickoffRegisteredAt: isDemoStartup ? undefined : new Date(t(-40)).toISOString(),
        startupSchoolEnrolledAt:
          isDemoStartup || i % 3 === 0 ? undefined : new Date(t(-35)).toISOString(),
      })
    }
    if (!isDemoStartup) {
      insert('bankDetails', {
        startupId,
        accountHolderName: `${s.name} Ltd`,
        sortCode: '20-00-00',
        accountNumber: `5000000${i}`,
      })
    }

    // Milestones: weeks already due are approved/submitted with some late.
    WORKSHOPS.forEach((w, week) => {
      const meta = workshopMeta[week]
      const unlockedAt = new Date(meta.unlocksAt).getTime()
      let status: 'waiting' | 'submitted' | 'approved' | 'changes_requested' = 'waiting'
      let lastSubmittedAt: number | undefined
      if (unlockedAt < now) {
        const dueAt = unlockedAt + 7 * DAY
        if (dueAt < now) {
          // Past weeks: most approved on time; some late or returned.
          const late = (i + week) % 4 === 0
          if (isDemoStartup && week === 2) {
            status = 'changes_requested'
            lastSubmittedAt = unlockedAt + 5 * DAY
          } else {
            status = 'approved'
            lastSubmittedAt = late ? dueAt + 3 * DAY : unlockedAt + 4 * DAY
          }
        } else if (!isDemoStartup && i % 2 === 0) {
          status = 'submitted'
          lastSubmittedAt = unlockedAt + 2 * DAY
        }
      }
      const factor =
        lastSubmittedAt && w.decays && lastSubmittedAt > unlockedAt + 7 * DAY
          ? Math.max(0.5, 1 - 0.1 * Math.ceil((lastSubmittedAt - unlockedAt - 7 * DAY) / (7 * DAY)))
          : 1
      insert('milestones', {
        startupId,
        milestoneTemplateId: templateIds[week],
        title: `Week ${week + 1}: ${w.milestone}`,
        description: w.description,
        amount: milestoneAmount,
        status,
        sortOrder: week,
        requireLink: true,
        requireFile: true,
        workshopEventId: meta.eventId,
        weekNumber: week + 1,
        unlocksAt: meta.unlocksAt,
        decays: w.decays,
        lastSubmittedAt,
        planLink: lastSubmittedAt
          ? `https://docs.example.com/${s.name}/week-${week + 1}`
          : undefined,
        approvedAt: status === 'approved' ? (lastSubmittedAt ?? now) + DAY : undefined,
        awardedAmount: status === 'approved' ? milestoneAmount * factor : undefined,
        adminComment:
          status === 'changes_requested'
            ? 'Great start — please attach your interview notes (not just the summary) so we can see the evidence.'
            : undefined,
      })
    })

    // Weekly updates (streaks) for past weeks.
    for (let w = 1; w <= 4; w++) {
      if (isDemoStartup && w === 1) continue
      if ((i + w) % 5 === 0) continue
      const weekOf = getMonday(new Date(t(-7 * w)))
      insert(
        'weeklyUpdates',
        {
          startupId,
          founderId: founderUserIds[isDemoStartup ? 0 : i],
          weekOf,
          highlight: [
            'Closed two pilots and shipped onboarding v2.',
            'Ran 6 interviews — pricing objections are about setup time, not cost.',
            'Launched the waitlist; 140 sign-ups in 4 days.',
            'Rebuilt the forecasting model; error down 18%.',
          ][w - 1],
          isFavorite: !isDemoStartup && w === 2 && i % 3 === 1,
          createdAt: new Date(t(-7 * w + 3)).toISOString(),
        },
        t(-7 * w + 3)
      )
    }

    // Metrics so the leaderboard has real category data.
    for (let d = 42; d >= 0; d -= 1) {
      const ts = new Date(t(-d)).toISOString().slice(0, 10) + 'T00:00:00.000Z'
      if (s.category !== 'deeptech') {
        insert('metricsData', {
          startupId,
          provider: 'tracker',
          metricKey: 'sessions',
          value: Math.round((20 + i * 7) * (1 + (42 - d) / (30 - i * 2)) + ((d * 7) % 11)),
          timestamp: ts,
          window: 'daily',
        })
        insert('metricsData', {
          startupId,
          provider: 'tracker',
          metricKey: 'pageviews',
          value: Math.round((55 + i * 12) * (1 + (42 - d) / 25) + ((d * 13) % 17)),
          timestamp: ts,
          window: 'daily',
        })
      }
      if (['saas', 'marketplace', 'services', 'hardware'].includes(s.category) && d % 7 === 0) {
        insert('metricsData', {
          startupId,
          provider: 'stripe',
          metricKey: 'mrr',
          value: Math.round((400 + i * 150) * (1 + (42 - d) / (60 - i * 4))),
          timestamp: ts,
          window: 'daily',
        })
      }
    }
    const calendar: Record<string, { commits: number; prs: number; issues: number }> = {}
    for (let d = 0; d < 40; d++) {
      if ((d + i) % 3 === 0 && s.category !== 'services') {
        const day = new Date(t(-d)).toISOString().slice(0, 10)
        calendar[day] = {
          commits: 2 + ((d * i) % 6),
          prs: d % 5 === 0 ? 1 : 0,
          issues: d % 7 === 0 ? 1 : 0,
        }
      }
    }
    insert('metricsData', {
      startupId,
      provider: 'github',
      metricKey: 'typed_contribution_calendar',
      value: 0,
      timestamp: new Date(now).toISOString(),
      window: 'daily',
      meta: calendar,
    })
    if (!isDemoStartup) {
      insert('trackerWebsites', {
        startupId,
        name: `${s.name} website`,
        domain: `${s.name.toLowerCase().replace(/\s/g, '')}.com`,
        lastEventAt: new Date(now).toISOString(),
      })
    }
  })

  // ── Attendance (programme team checked founders in) ──────────────
  for (const event of attendanceEvents) {
    FOUNDER_NAMES.forEach((_, f) => {
      if (f >= 12) return
      const skip = (f * 7 + event.date.length + Number(event.date.slice(8, 10))) % 6 === 0
      if (skip && f !== 0) return
      const profileStartup = f === 0 || f === 8 ? startupIds[0] : startupIds[f < 8 ? f : f - 8]
      insert('attendance', {
        eventId: event.id,
        userId: founderUserIds[f],
        startupId: profileStartup,
        checkedInAt: new Date(event.date).toISOString(),
        checkedInByUserId: adminId,
      })
    })
  }

  // ── Announcements ────────────────────────────────────────────────
  const announce = (title: string, body: string, daysAgo: number, section?: string) =>
    insert(
      'announcements',
      {
        cohortId,
        title,
        body,
        sentByUserId: adminId,
        sentAt: new Date(t(-daysAgo)).toISOString(),
        recipientCount: 12,
        section,
      },
      t(-daysAgo)
    )
  announce(
    'Welcome to Accelerate ME Autumn 2026',
    'Complete your Check-In on the dashboard (5 tasks) before Kickoff Drinks. Workshops run every Thursday 6–9pm; each one unlocks a milestone at 9pm.',
    24
  )
  announce(
    'New milestone rules',
    'Every milestone is now worth the same. Full value for 7 days after it unlocks; after the Thursday 9pm deadline it drops 10% per week (floor 50%). Sales weeks are tagged "No decay". See Funding for details.',
    2,
    'funding'
  )
  announce(
    'Week 3 materials added',
    'The Customer Interviews deck is confidential, so we have added a written steer in Resources → Workshop Materials.',
    1,
    'resources'
  )

  // ── Perks & resources ────────────────────────────────────────────
  ;[
    ['AWS Activate Credits', 'Up to $5,000 in AWS credits.', 'Cloud', 'Amazon Web Services'],
    ['Notion for Startups', '6 months of Notion Plus free.', 'Productivity', 'Notion'],
    ['HubSpot for Startups', '90% off HubSpot CRM in year one.', 'Sales & Marketing', 'HubSpot'],
    ['Legal Office Hours', '5 hours of free legal advice.', 'Legal & Finance', 'AME Partners'],
  ].forEach(([title, description, category, providerName], i) =>
    insert('perks', {
      title,
      description,
      category,
      providerName,
      url: 'https://example.com/perk',
      isActive: true,
      isPartnership: i === 3,
      sortOrder: i,
    })
  )
  ;[
    ['The Mom Test', 'book', 'Customer Discovery', 'https://www.momtestbook.com'],
    [
      'How to Get Startup Ideas — Paul Graham',
      'other_reading',
      'Strategy',
      'https://paulgraham.com/startupideas.html',
    ],
    [
      'YC: How to Talk to Users',
      'video',
      'Customer Discovery',
      'https://www.youtube.com/watch?v=z1iF1c8w5Lg',
    ],
    ['Lenny’s Podcast: Pricing', 'podcast', 'Pricing', 'https://www.lennyspodcast.com'],
  ].forEach(([title, category, topic, url], i) =>
    insert('resources', { title, category, topic, url, isActive: true, sortOrder: 100 + i })
  )

  // ── Alumni directory ─────────────────────────────────────────────
  for (const [fullName, company, role, sector, description, tags, location, year] of ALUMNI) {
    insert('alumni', {
      fullName,
      company,
      role,
      sector,
      description,
      tags,
      location,
      year,
      cohortLabel: `Cohort ${year - 2013}`,
      linkedinUrl: `https://www.linkedin.com/in/${fullName.toLowerCase().replace(/[^a-z]+/g, '-')}`,
      companyUrl: `https://${company.toLowerCase().replace(/[^a-z]+/g, '')}.com`,
    })
  }

  // ── Invoices for the demo startup ────────────────────────────────
  const fileId = db.insertAt('_storage', { url: 'data:application/pdf;base64,' }, t(-30))
  insert('invoices', {
    startupId: startupIds[0],
    uploadedByUserId: founderUserIds[0],
    vendorName: 'Amazon Web Services',
    invoiceDate: new Date(t(-20)).toISOString().slice(0, 10),
    amountGbp: 240,
    category: 'Cloud Infrastructure',
    description: 'Hosting for the pilot',
    storageId: fileId,
    fileName: 'Northstar Invoice 1.pdf',
    status: 'paid',
    approvedAt: new Date(t(-15)).toISOString(),
    paidAt: new Date(t(-10)).toISOString(),
  })
}
