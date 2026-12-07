'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Sidebar } from '@/components/sidebar'
import { useWaitForUser } from '@/hooks/useWaitForUser'
import { Settings } from 'lucide-react'
import { UserButton } from '@clerk/nextjs'
import { cn } from '@/lib/utils'
import { FounderBanners } from '@/components/programme/founder-banners'

type FounderNavItem = {
  title: string
  href: string
  icon: string
  mobileOnly?: boolean
  badge?: string
  section?: string
}

function FounderHeader() {
  const pathname = usePathname()

  return (
    <header
      className="hidden h-12 shrink-0 border-b bg-background lg:block"
      style={{ borderBottomColor: 'hsl(var(--border-strong))' }}
    >
      <div className="flex h-full items-center justify-end gap-1 px-6 lg:ml-56">
        <Link
          href="/founder/settings"
          className={cn(
            'flex items-center gap-1.5  px-2.5 py-1.5 text-xs font-medium transition-colors',
            pathname.startsWith('/founder/settings')
              ? 'text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Settings className="h-3.5 w-3.5" />
          Settings
        </Link>
        <div className="ml-2 flex items-center">
          <UserButton />
        </div>
      </div>
    </header>
  )
}

export default function FounderLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isLoading, timedOut } = useWaitForUser()

  // Founders always pass. Admins/super_admins only pass if they also have a
  // founderProfile (some admins are also founders). Admins without a profile
  // get redirected with a "wrong role" message instead of letting downstream
  // founder-only queries throw.
  const access = useQuery(api.users.founderRouteAccess, user ? undefined : 'skip')
  const hasFounderAccess = access === 'founder' || access === 'admin-with-profile'

  const profileData = useQuery(api.founderProfile.get, hasFounderAccess ? undefined : 'skip')
  const onboardingIncomplete =
    profileData !== undefined && profileData?.founderProfile?.onboardingStatus !== 'completed'
  const unread = useQuery(
    api.programme.unreadAnnouncements,
    hasFounderAccess && !onboardingIncomplete ? undefined : 'skip'
  )
  const changedSections = new Set(unread?.sections ?? [])

  useEffect(() => {
    if (isLoading) return

    if (!user || timedOut) {
      window.location.href = '/login'
      return
    }

    if (access === undefined) return

    if (access === 'admin-no-profile') {
      window.location.href = '/access-required?reason=founder-only'
      return
    }

    if (access === 'unauthorized') {
      window.location.href = '/access-required'
    }
  }, [user, isLoading, timedOut, access])

  // Redirect non-onboarded founders to onboarding page
  useEffect(() => {
    if (!onboardingIncomplete) return
    if (pathname.startsWith('/founder/onboarding')) return
    router.replace('/founder/onboarding')
  }, [onboardingIncomplete, pathname, router])

  if (isLoading || (user && access === undefined)) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <div className="text-sm text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (!user || !hasFounderAccess) {
    return null
  }

  const navItems = (
    [
      { title: 'Dashboard', href: '/founder/dashboard', icon: 'LayoutDashboard' },
      {
        title: 'Leaderboard',
        href: '/founder/leaderboard',
        icon: 'Trophy',
        section: 'leaderboard',
      },
      {
        title: 'Announcements',
        href: '/founder/announcements',
        icon: 'Megaphone',
        badge: unread && unread.unread.length > 0 ? String(unread.unread.length) : undefined,
      },
      { title: 'Funding', href: '/founder/funding', icon: 'Target', section: 'funding' },
      { title: 'Analytics', href: '/founder/analytics', icon: 'TrendingUp', section: 'analytics' },
      {
        title: 'Integrations',
        href: '/founder/integrations',
        icon: 'Plug',
        section: 'integrations',
      },
      { title: 'Invoices', href: '/founder/invoices', icon: 'FileText', section: 'invoices' },
      {
        title: 'Attendance',
        href: '/founder/attendance',
        icon: 'UserCheck',
        section: 'attendance',
      },
      { title: 'Alumni', href: '/founder/alumni', icon: 'GraduationCap', section: 'alumni' },
      { title: 'Perks', href: '/founder/perks', icon: 'Gift', section: 'perks' },
      { title: 'Resources', href: '/founder/resources', icon: 'BookOpen', section: 'resources' },
      { title: 'Calendar', href: '/founder/calendar', icon: 'Calendar', section: 'calendar' },
      { title: 'Settings', href: '/founder/settings', icon: 'Settings', mobileOnly: true },
    ] as FounderNavItem[]
  ).map(({ section, ...item }: FounderNavItem) => ({
    ...item,
    // "New" marks sections an unread announcement says have changed.
    badge: item.badge ?? (section && changedSections.has(section) ? 'New' : undefined),
  }))

  return (
    <div className="fixed inset-0 overflow-hidden bg-background">
      <Sidebar
        title="Accelerate ME"
        subtitle="Founder Portal"
        navItems={navItems}
        showCohortSelector={false}
        navigationDisabled={onboardingIncomplete}
      />

      {/* Main content */}
      <div className="flex h-full flex-col">
        <FounderHeader />
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-y-none p-4 pt-16 lg:ml-56 lg:px-10 lg:py-8">
          {!onboardingIncomplete && <FounderBanners />}
          {children}
        </main>
      </div>
    </div>
  )
}
