'use client'

import dynamic from 'next/dynamic'

// Loaded client-only: the demo backend lives in localStorage.
export const DemoProvider = dynamic(
  () => import('@/lib/demo/provider').then((m) => m.DemoConvexProvider),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <div className="text-sm text-muted-foreground">Loading...</div>
      </div>
    ),
  }
)
