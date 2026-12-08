type FbqEventName =
  | 'Lead'
  | 'CompleteRegistration'
  | 'InitiateCheckout'
  | 'Subscribe'
  | 'Purchase'
  | 'AddPaymentInfo'
  | 'Contact'

interface FbqEventParams {
  value?: number
  currency?: string
  content_name?: string
  content_category?: string
  predicted_ltv?: number
  [key: string]: unknown
}

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  queue?: unknown[][]
  push?: unknown
  loaded?: boolean
  version?: string
}

declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
    /** The booking site's own pixel (tenant), set once it is initialised. */
    __tenantPixelId?: string
  }
}

const FBEVENTS_SRC = 'https://connect.facebook.net/en_US/fbevents.js'

/** Platform (éPure Drive SaaS) pixel — sign-ups and subscriptions. */
export function trackPixelEvent(event: FbqEventName, params?: FbqEventParams): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return
  window.fbq('track', event, params)
}

/** Same stub Meta's base snippet installs; calls queue until fbevents.js loads. */
function ensureFbq(): Fbq {
  if (typeof window.fbq === 'function') return window.fbq
  const stub: Fbq = (...args: unknown[]) => {
    if (stub.callMethod) stub.callMethod(...args)
    else stub.queue?.push(args)
  }
  stub.queue = []
  stub.push = stub
  stub.loaded = true
  stub.version = '2.0'
  window.fbq = stub
  if (!window._fbq) window._fbq = stub

  const script = document.createElement('script')
  script.async = true
  script.src = FBEVENTS_SRC
  document.head.appendChild(script)
  return stub
}

/** Loads the tenant's own pixel on its booking site (call only after cookie consent). */
export function initTenantPixel(pixelId: string): void {
  if (typeof window === 'undefined' || window.__tenantPixelId === pixelId) return
  const fbq = ensureFbq()
  fbq('init', pixelId)
  fbq('trackSingle', pixelId, 'PageView')
  window.__tenantPixelId = pixelId
}

/**
 * Booking-funnel events go only to the tenant's pixel (trackSingle), never to
 * the platform's, so one rental company's ads never learn from another's.
 */
export function trackTenantPixelEvent(event: FbqEventName, params?: FbqEventParams): void {
  if (typeof window === 'undefined') return
  const pixelId = window.__tenantPixelId
  if (!pixelId || typeof window.fbq !== 'function') return
  window.fbq('trackSingle', pixelId, event, params)
}

// A card payment finishes on Stripe/Square, which sends the guest back to the
// car page with ?booked=true. The value is kept for that one Purchase event.
const PENDING_PURCHASE_KEY = 'pending_booking_purchase'

export function rememberPendingPurchase(value: number, contentName: string): void {
  try {
    sessionStorage.setItem(PENDING_PURCHASE_KEY, JSON.stringify({ value, contentName }))
  } catch {
    // storage blocked — the Purchase event just goes without a value
  }
}

export function takePendingPurchase(): { value: number; contentName: string } | null {
  try {
    const raw = sessionStorage.getItem(PENDING_PURCHASE_KEY)
    if (!raw) return null
    sessionStorage.removeItem(PENDING_PURCHASE_KEY)
    const parsed = JSON.parse(raw) as { value?: unknown; contentName?: unknown }
    if (typeof parsed.value !== 'number' || typeof parsed.contentName !== 'string') return null
    return { value: parsed.value, contentName: parsed.contentName }
  } catch {
    return null
  }
}
