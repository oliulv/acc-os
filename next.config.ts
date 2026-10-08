import type { NextConfig } from 'next'

const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'

// Demo mode swaps Clerk for a local stub so the real UI runs with no auth
// service; Convex functions run in the browser (see lib/demo/).
const demoAliases: Record<string, string> = isDemo
  ? { '@clerk/nextjs': './lib/demo/clerk.tsx' }
  : {}

const nextConfig: NextConfig = {
  /* config options here */
  turbopack: {
    root: process.cwd(),
    resolveAlias: demoAliases,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/ingest/static/:path*',
        destination: 'https://eu-assets.i.posthog.com/static/:path*',
      },
      {
        source: '/ingest/:path*',
        destination: 'https://eu.i.posthog.com/:path*',
      },
    ]
  },
}

export default nextConfig
