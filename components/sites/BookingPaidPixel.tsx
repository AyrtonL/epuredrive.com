'use client'

import { useEffect } from 'react'
import { takePendingPurchase, trackTenantPixelEvent } from '@/lib/meta-pixel'

/**
 * Rendered on the car page when Stripe/Square sends the guest back with
 * ?booked=true. Fires Purchase once: the pending value is removed when read,
 * so a reload doesn't count the booking twice. The pixel may still be loading
 * (it waits for consent), so it retries briefly.
 */
export default function BookingPaidPixel() {
  useEffect(() => {
    const pending = takePendingPurchase()
    if (!pending) return
    let tries = 0
    const timer = window.setInterval(() => {
      tries += 1
      if (window.__tenantPixelId || tries >= 20) {
        window.clearInterval(timer)
        trackTenantPixelEvent('Purchase', { value: pending.value, currency: 'USD', content_name: pending.contentName })
      }
    }, 250)
    return () => window.clearInterval(timer)
  }, [])

  return null
}
