# Accelerator OS

An operating system for running startup accelerator programs. Manages the full lifecycle — from cohort setup and founder onboarding through milestone-based funding, invoice processing, and resource curation.

## Tech Stack

- **Framework**: Next.js (App Router)
- **Runtime**: Bun
- **Backend & Database**: Convex (real-time queries, mutations, file storage)
- **Auth**: Clerk
- **Email**: Resend
- **Deployment**: Vercel + Convex Cloud

## Getting Started

```bash
bun install
bun dev
```

Visit http://localhost:3000

### Required env vars

The traffic tracker endpoint uses two server-only secrets. Set both in
your Convex env (dev and prod) before running locally or deploying:

```bash
npx convex env set TRACKER_HASH_SECRET "$(openssl rand -hex 32)"
npx convex env set TRACKER_PROXY_SECRET "$(openssl rand -hex 32)"
```

Set the same `TRACKER_PROXY_SECRET` in your Vercel project env so the
Next.js proxy route can authenticate to Convex. The hash secret is only
needed inside Convex — rotating it invalidates all live tracker session
ids, so rotate at UTC midnight when impact is minimal.

## Architecture

### Admin Portal (`/admin`)

Cohort-scoped routes under `/admin/[cohortSlug]/` with a few global routes (`/admin/cohorts`, `/admin/settings`, `/admin/resources`).

- **Cohorts** — create and manage accelerator cohorts
- **Startups** — enrol startups, assign founders, manage profiles
- **Funding & Milestones** — define milestone templates, review submissions, approve payouts
- **Invoices** — review founder-submitted invoices, approve/reject, forward to Xero via email
- **Events** — schedule cohort events and link resources
- **Resources** — curate a library of videos, podcasts, books, and reading materials with drag-and-drop ordering; review founder-suggested resources
- **Leaderboard** — track startup metrics and rankings
- **Admin Management** — invite admins, delegate permissions per cohort
- **Perks** — manage partner perks available to founders

### Founder Portal (`/founder`)

Flat routes — cohort is resolved from the founder's startup.

- **Dashboard** — overview of funding, milestones, and key metrics
- **Onboarding** — guided setup (personal details, startup profile, bank details)
- **Funding & Milestones** — view allocated funding, submit milestones for review
- **Invoices** — upload invoices with receipts for reimbursement
- **Resources** — browse curated content across four media types, suggest new resources
- **Calendar** — upcoming cohort events
- **Analytics** — website traffic tracking via integrations
- **Perks** — browse available partner perks
- **Settings** — profile and startup details

### Backend (`/convex`)

All server logic lives in Convex — schema, queries, mutations, actions, and cron jobs. Custom function wrappers in `convex/functions.ts` (built with `convex-helpers`) handle structured logging and auth context.

## Development

```bash
bun run typecheck    # Type check
bun run lint         # ESLint
bun run lint:fix     # Auto-fix lint issues
bun run format       # Prettier
bun test             # Run all tests
bun run check        # All checks (lint + format + typecheck + test)
```

## Testing

Tests use [Bun's test runner](https://bun.sh/docs/cli/test) and are colocated with source files (`.test.ts` alongside the module they test).

```bash
bun test                        # Run all tests
bun test convex/lib/scoring     # Run a specific test file
bun test -- -t "slugify"        # Filter by test name
```

**What's covered:**

- `convex/lib/scoring.ts` — scoring engine (growth rates, power-law normalization, computeLeaderboardScore, favorite multiplier)
- `convex/leaderboard.ts` — leaderboard orchestration: pure helpers (assembleCategoryRaw, deriveFavorites, assignRanks) with full unit coverage
- `convex/lib/streak.ts` — weekly-update streak computation (deadlines, duplicates, malformed weekOf)
- `convex/lib/stripeMrr.ts` — MRR normalization from Stripe billing intervals
- `convex/lib/slugify.ts` — URL slug generation and uniqueness
- `convex/lib/tokens.ts` — token generation and expiration
- `convex/lib/invoiceLogic.ts` — invoice numbering, status transitions, balance calculation
- `convex/invoiceValidation.ts` — invoice filename validation
- `convex/notifications.ts` — E.164 phone regex and auth checks
- `convex/auth.ts` — delegated-permission decision logic (`permissionRowsGrantAccess`)
- `convex/fileClone.ts` — schema-drift guard for `FILE_REF_FIELDS` (ensures every `_storage` schema reference stays registered)
- `lib/schemas.ts` — Zod validation schemas
- `lib/invoice-status.ts` — status display variants, labels, and filters
- `lib/logging.ts` — log serialization (truncation, redaction, depth limits)

CI runs all tests automatically on every PR and push to main.

## Logging

- **Client**: `logClientError()` from `lib/logging.ts`
- **Server**: `logServerInfo()`, `logServerWarn()`, `logServerError()` from `lib/logging.ts`
- **Convex**: Automatic via custom function wrappers — logs success and slow executions

## Offline UI demo

Run `npm run dev:demo` and open http://localhost:3000 (or the port printed by Next.js).
No Clerk, Convex, or analytics credentials are required. Demo mode serves a standalone
founder portal at all application routes and blocks API/analytics endpoints. It uses
sample data and simulated submission delays, with changes persisted in browser localStorage.
Use **Reset sample data** in the sidebar to start over.

Available interactions include milestone submissions, invoice creation/search, event
registration, integration connection toggles, perk claims, weekly updates, and profile
settings. Integrations and submissions are simulated; resources contain sample guidance.
The admin and authentication workflows are not replicated in this founder demo.

For a production demo build, use `npm run build:demo` then `npm run start:demo`.
The normal development/build scripts continue to use the live services.
