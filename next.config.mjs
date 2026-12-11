/** Keep in sync with middleware.ts. Netlify purges its CDN cache on every deploy. */
const MARKETING_CDN_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400, durable'

/**
 * Netlify sets CONTEXT at build time: 'production' for epuredrive.com,
 * 'deploy-preview' for pull requests and 'branch-deploy' for branches such as
 * `staging`. Everything that isn't production runs Stripe in test mode (see
 * lib/stripe/index.ts) and links back to its own address instead of
 * epuredrive.com, so a test checkout returns to the test site.
 */
const netlifyContext = process.env.CONTEXT
const isNetlifyNonProduction = Boolean(netlifyContext) && netlifyContext !== 'production'
const buildEnv = {}
if (isNetlifyNonProduction) {
  buildEnv.STRIPE_TEST_MODE = '1'
  if (process.env.DEPLOY_PRIME_URL) {
    process.env.NEXT_PUBLIC_APP_URL = process.env.DEPLOY_PRIME_URL
    buildEnv.NEXT_PUBLIC_APP_URL = process.env.DEPLOY_PRIME_URL
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: buildEnv,
  experimental: {
    // Car image uploads go through a Server Action (uploadCarImage). The
    // default Server Action body limit is 1MB, which silently rejects most
    // photos and leaves the UI stuck on "Uploading…". Match the 10MB per-file
    // cap enforced in upload-actions.ts / ImageUploader.
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  // Marketing pages render the same HTML for every visitor, but the root
  // layout reads headers() (for <html lang>) so Next marks them dynamic and
  // sends `Cache-Control: private, no-store` — every visit waited on a
  // function. Let Netlify's CDN cache them instead. Netlify purges its cache
  // on each deploy, so copy changes still go live immediately. Browsers keep
  // Next's no-store; only the CDN caches. Host-restricted so tenant sites
  // (slug.epuredrive.com/, DB-driven) are never cached here.
  async headers() {
    const cdnCache = {
      key: 'Netlify-CDN-Cache-Control',
      value: MARKETING_CDN_CACHE,
    }
    // '/' may also answer with a language redirect from middleware; that
    // response sets its own `no-store`, which wins over this header, and on
    // Netlify it is produced at the edge before the cache is consulted.
    return [
      '/', '/es', '/features', '/es/features', '/faq', '/es/faq', '/pricing',
      '/compare/hq-rental', '/compare/rentsyst',
      '/guides/start-car-rental-business-florida', '/guides/turo-to-direct-bookings',
      '/terms', '/privacy', '/cookies',
    ].map((source) => ({
      source,
      has: [{ type: 'host', value: 'epuredrive.com' }],
      headers: [cdnCache],
    }))
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'brwzjwbpguiignrxvjdc.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
}

export default nextConfig
