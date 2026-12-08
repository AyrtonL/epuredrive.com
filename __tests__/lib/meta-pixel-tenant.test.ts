import {
  initTenantPixel,
  rememberPendingPurchase,
  takePendingPurchase,
  trackTenantPixelEvent,
} from '@/lib/meta-pixel'
import { trackBookingSubmit } from '@/lib/analytics'

const TENANT = '1111111111111111'

function queued(): unknown[][] {
  return (window.fbq?.queue ?? []) as unknown[][]
}

beforeEach(() => {
  delete window.fbq
  delete window._fbq
  delete window.__tenantPixelId
  sessionStorage.clear()
  document.head.innerHTML = ''
})

describe('tenant Meta pixel', () => {
  it('loads fbevents once and inits the tenant pixel with a PageView', () => {
    initTenantPixel(TENANT)
    initTenantPixel(TENANT)
    expect(document.querySelectorAll('script[src*="fbevents.js"]')).toHaveLength(1)
    expect(queued()).toEqual([
      ['init', TENANT],
      ['trackSingle', TENANT, 'PageView'],
    ])
  })

  it('sends booking events only to the tenant pixel (trackSingle)', () => {
    initTenantPixel(TENANT)
    trackTenantPixelEvent('Lead', { value: 300, currency: 'USD' })
    expect(queued()[2]).toEqual(['trackSingle', TENANT, 'Lead', { value: 300, currency: 'USD' }])
  })

  it('does nothing when the site has no pixel (or no consent yet)', () => {
    expect(() => trackTenantPixelEvent('Lead', { value: 1 })).not.toThrow()
    expect(window.fbq).toBeUndefined()
  })

  it('reports a reservation request as Lead and a card checkout as AddPaymentInfo + pending Purchase', () => {
    initTenantPixel(TENANT)
    trackBookingSubmit({ car_make: 'Audi', car_model: 'Q3', total: 250, payment_method: 'request' })
    trackBookingSubmit({ car_make: 'Audi', car_model: 'Q3', total: 400, payment_method: 'online' })
    const events = queued().slice(2).map((call) => call[2])
    expect(events).toEqual(['Lead', 'AddPaymentInfo'])
    expect(takePendingPurchase()).toEqual({ value: 400, contentName: 'Audi Q3' })
  })

  it('hands out the pending purchase only once so a reload cannot double count', () => {
    rememberPendingPurchase(500, 'VW Atlas')
    expect(takePendingPurchase()).toEqual({ value: 500, contentName: 'VW Atlas' })
    expect(takePendingPurchase()).toBeNull()
  })
})
