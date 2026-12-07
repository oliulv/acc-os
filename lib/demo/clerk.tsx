'use client'

/**
 * Demo-mode replacement for `@clerk/nextjs` (aliased in next.config.ts when
 * NEXT_PUBLIC_DEMO_MODE=true). The "signed-in" user is the persona chosen on
 * /demo; no Clerk scripts or network calls are loaded.
 */

import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { getPersona, setPersona, currentClerkId } from './session'
import { resetDemo } from './provider'

export function ClerkProvider({ children }: { children: React.ReactNode; [key: string]: unknown }) {
  return <>{children}</>
}

export function useAuth() {
  const userId = typeof window === 'undefined' ? null : currentClerkId()
  return {
    isLoaded: true,
    isSignedIn: !!userId,
    userId,
    sessionId: userId ? 'demo-session' : null,
    orgId: null,
    orgRole: null,
    getToken: async () => 'demo-token',
    signOut: async () => {
      window.location.href = '/demo'
    },
  }
}

export function useUser() {
  const persona = getPersona()
  return {
    isLoaded: true,
    isSignedIn: true,
    user: {
      id: currentClerkId(),
      fullName: persona === 'admin' ? 'Jordan Ellis' : 'Alex Morgan',
      primaryEmailAddress: {
        emailAddress: persona === 'admin' ? 'jordan@accelerateme.test' : 'alex@northstar.test',
      },
      emailAddresses: [],
      imageUrl: '',
    },
  }
}

export function useClerk() {
  return {
    signOut: async (opts?: { redirectUrl?: string }) => {
      window.location.href = opts?.redirectUrl ?? '/demo'
    },
  }
}

export function SignOutButton({ children }: { children: React.ReactNode; redirectUrl?: string }) {
  return (
    <span
      onClick={() => {
        window.location.href = '/demo'
      }}
    >
      {children}
    </span>
  )
}

export function SignIn() {
  return null
}

export function SignUp() {
  return null
}

/** Avatar menu: switch between the founder and admin views or reset the data. */
export function UserButton() {
  const [open, setOpen] = useState(false)
  const persona = getPersona()
  const initials = persona === 'admin' ? 'JE' : 'AM'
  const switchTo = (next: 'founder' | 'admin') => {
    setPersona(next)
    window.location.href = next === 'admin' ? '/admin' : '/founder/dashboard'
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          aria-label="Account menu"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[11px] font-medium text-primary-foreground"
        >
          {initials}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-1 text-sm">
        <p className="px-3 py-2 text-xs text-muted-foreground">
          Demo · signed in as {persona === 'admin' ? 'programme admin' : 'founder'}
        </p>
        <button
          className="w-full px-3 py-2 text-left hover:bg-muted"
          onClick={() => switchTo(persona === 'admin' ? 'founder' : 'admin')}
        >
          Switch to {persona === 'admin' ? 'founder' : 'admin'} view
        </button>
        <button
          className="w-full px-3 py-2 text-left hover:bg-muted"
          onClick={() => {
            resetDemo()
            window.location.href = persona === 'admin' ? '/admin' : '/founder/onboarding'
          }}
        >
          Reset demo data
        </button>
        <button
          className="w-full px-3 py-2 text-left hover:bg-muted"
          onClick={() => {
            window.location.href = '/demo'
          }}
        >
          Sign out
        </button>
      </PopoverContent>
    </Popover>
  )
}
