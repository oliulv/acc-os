import type { Metadata } from 'next'
import { Geist, Geist_Mono, Source_Serif_4 } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import { ConvexClientProvider } from '@/components/providers/ConvexClientProvider'
import { AnalyticsProvider } from '@/components/providers/AnalyticsProvider'
import { DemoProvider } from '@/components/providers/DemoProvider'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

const sourceSerif = Source_Serif_4({
  variable: '--font-source-serif',
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  style: ['normal', 'italic'],
})

export const metadata: Metadata = {
  title: 'Accelerate ME',
  description: 'Internal tool for managing cohorts, startups, and founders',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    return (
      <html lang="en">
        <body
          className={`${geistSans.variable} ${geistMono.variable} ${sourceSerif.variable} antialiased`}
        >
          <DemoProvider>{children}</DemoProvider>
        </body>
      </html>
    )
  }

  return (
    <ClerkProvider signInUrl="/login">
      <ConvexClientProvider>
        <html lang="en">
          <body
            className={`${geistSans.variable} ${geistMono.variable} ${sourceSerif.variable} antialiased`}
          >
            {children}
            <AnalyticsProvider />
          </body>
        </html>
      </ConvexClientProvider>
    </ClerkProvider>
  )
}
