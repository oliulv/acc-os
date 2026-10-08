import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

// Public routes that don't require authentication
const isPublicRoute = createRouteMatcher([
  '/login(.*)',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/invite(.*)',
  '/api/webhooks(.*)',
  '/api/tracker(.*)', // Tracker endpoints are public (CORS enabled)
  '/tracker.js', // Tracker script is public
])

const authenticatedProxy = clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    const { userId } = await auth()

    if (!userId) {
      // Redirect to custom login page instead of Clerk's default.
      // We intentionally do NOT pass redirect_url here so that post-login
      // always goes through our own routing (/ → /admin or /founder/...),
      // which then shows the cohort selection screen for admins.
      const loginUrl = new URL('/login', req.url)
      return NextResponse.redirect(loginUrl)
    }
  }
})

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}

export default function proxy(req: NextRequest, event: Parameters<typeof authenticatedProxy>[1]) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    const { pathname } = req.nextUrl
    // No backend in demo mode: API routes and analytics are disabled, and
    // sign-in is replaced by the demo persona picker.
    if (pathname.startsWith('/api/') || pathname.startsWith('/ingest/')) {
      return NextResponse.json({ error: 'API calls are disabled in demo mode' }, { status: 503 })
    }
    if (pathname === '/' || pathname.startsWith('/login') || pathname.startsWith('/sign-')) {
      return NextResponse.redirect(new URL('/demo', req.url))
    }
    return NextResponse.next()
  }
  return authenticatedProxy(req, event)
}
