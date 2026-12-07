'use client'

import { Building2, ShieldCheck } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { setPersona, type DemoPersona } from '@/lib/demo/session'
import { resetDemo } from '@/lib/demo/provider'

/** Demo-mode sign-in: pick which seeded user to view the portal as. */
export default function DemoSignInPage() {
  function enter(persona: DemoPersona) {
    setPersona(persona)
    window.location.href = persona === 'admin' ? '/admin' : '/founder/onboarding'
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-display">Accelerate ME</h1>
          <p className="text-muted-foreground">
            Offline demo — sample data, no accounts and no network calls. Changes are saved in this
            browser.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <Building2 className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-base">Founder</CardTitle>
              <CardDescription>Alex Morgan, Northstar. Starts at onboarding.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full" onClick={() => enter('founder')}>
                Continue as founder
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <ShieldCheck className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-base">Programme team</CardTitle>
              <CardDescription>Review milestones, check founders in, send updates.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full" onClick={() => enter('admin')}>
                Continue as admin
              </Button>
            </CardContent>
          </Card>
        </div>
        <button
          className="text-xs text-muted-foreground underline"
          onClick={() => {
            resetDemo()
            window.location.reload()
          }}
        >
          Reset demo data
        </button>
      </div>
    </div>
  )
}
