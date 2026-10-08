/**
 * Demo-mode session: which seeded user is "signed in". Persisted in
 * localStorage so a full page reload keeps the same persona.
 */

export type DemoPersona = 'founder' | 'admin'

export const DEMO_CLERK_IDS: Record<DemoPersona, string> = {
  founder: 'demo_founder',
  admin: 'demo_admin',
}

const SESSION_KEY = 'ame-demo-persona'

export function getPersona(): DemoPersona {
  if (typeof window === 'undefined') return 'founder'
  return window.localStorage.getItem(SESSION_KEY) === 'admin' ? 'admin' : 'founder'
}

export function setPersona(persona: DemoPersona) {
  window.localStorage.setItem(SESSION_KEY, persona)
}

export function currentClerkId(): string {
  return DEMO_CLERK_IDS[getPersona()]
}

export const DEMO_DB_KEY = 'ame-demo-db-v2'
