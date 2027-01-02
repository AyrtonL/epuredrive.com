import { ImageResponse } from 'next/og'
import { createEdgeClient } from '@/lib/supabase/edge'

// Share-preview image (WhatsApp, iMessage, Facebook, X) for every page of a
// tenant site, the owner portal included, unless a page sets its own image.
export const alt = 'Booking site'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/svg+xml'])
const MAX_LOGO_BYTES = 2_000_000

/**
 * The tenant's logo as a data URL, or null. Only logos in this project's
 * public storage are fetched (no arbitrary URLs from the server), and any
 * failure just leaves the logo out instead of breaking the whole image.
 */
async function logoDataUrl(logoUrl: string | null | undefined): Promise<string | null> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!logoUrl || !base || !logoUrl.startsWith(`${base}/storage/v1/object/public/`)) return null
  try {
    const res = await fetch(logoUrl, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) return null
    const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    if (!LOGO_TYPES.has(type)) return null
    const bytes = Buffer.from(await res.arrayBuffer())
    if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) return null
    return `data:${type};base64,${bytes.toString('base64')}`
  } catch {
    return null
  }
}

export default async function OGImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  let tenant: {
    name: string | null
    brand_name: string | null
    logo_url: string | null
    tagline: string | null
    primary_color: string | null
    site_theme: string | null
    plan: string | null
  } | null = null
  try {
    const { data } = await createEdgeClient()
      .from('tenants')
      .select('name, brand_name, logo_url, tagline, primary_color, site_theme, plan')
      .eq('slug', slug)
      .maybeSingle()
    tenant = data
  } catch {
    tenant = null
  }

  const displayName = tenant?.brand_name || tenant?.name || 'Car Rental'
  const tagline = tenant?.tagline || 'Book your car online'
  const isLight = tenant?.site_theme === 'light'
  const rawColor = tenant?.primary_color ?? ''
  const primaryColor = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : (isLight ? '#111111' : '#ffffff')
  const logo = await logoDataUrl(tenant?.logo_url)
  // Max/Enterprise sites are white-label: no éPure badge, as on the site itself.
  const showBadge = !['max', 'enterprise'].includes(tenant?.plan ?? '')
  const nameSize = displayName.length > 28 ? 56 : 72

  return new ImageResponse(
    (
      <div
        style={{
          background: isLight ? '#FAFAFA' : '#040404',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'sans-serif',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Glow and top line in the tenant's primary color */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: `radial-gradient(ellipse at 50% 40%, ${primaryColor}22 0%, transparent 60%)`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '15%',
            right: '15%',
            height: 4,
            background: `linear-gradient(to right, transparent, ${primaryColor}, transparent)`,
          }}
        />

        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            alt=""
            width={160}
            height={160}
            style={{ marginBottom: 32, objectFit: 'contain' }}
          />
        )}

        <div
          style={{
            fontSize: nameSize,
            fontWeight: 900,
            color: isLight ? '#111111' : 'white',
            letterSpacing: '-2px',
            display: 'flex',
            marginBottom: 16,
            textAlign: 'center',
            maxWidth: '85%',
          }}
        >
          {displayName}
        </div>

        <div
          style={{
            fontSize: 30,
            color: isLight ? 'rgba(17,17,17,0.55)' : 'rgba(255,255,255,0.6)',
            fontWeight: 500,
            textAlign: 'center',
            maxWidth: 800,
            display: 'flex',
          }}
        >
          {tagline}
        </div>

        {showBadge && (
          <div
            style={{
              position: 'absolute',
              bottom: 40,
              display: 'flex',
              fontSize: 14,
              color: isLight ? 'rgba(17,17,17,0.35)' : 'rgba(255,255,255,0.25)',
              letterSpacing: '4px',
              textTransform: 'uppercase',
              fontWeight: 700,
            }}
          >
            Powered by epuredrive.com
          </div>
        )}
      </div>
    ),
    { ...size }
  )
}
