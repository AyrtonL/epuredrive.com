// lib/booking/suggestedTotal.ts
//
// Suggested total for a dashboard booking: car daily rate × nights, plus the
// selected extras (per-day extras repriced for the current nights). Reuses
// computeQuote so the dashboard and the public widget price the same way.

import type { ReservationExtra } from '@/lib/supabase/types'
import { computeQuote } from '@/lib/booking/quote'

export interface SuggestedTotal {
  nights: number
  dailyRate: number
  /** True when a weekly or monthly rate set the rental price */
  longRate: boolean
  rental: number
  extras: number
  total: number
}

export function suggestBookingTotal(input: {
  dailyRate: number | null | undefined
  weeklyRate?: number | null
  monthlyRate?: number | null
  nights: number | null
  extras: readonly ReservationExtra[]
}): SuggestedTotal | null {
  const dailyRate = Number(input.dailyRate) || 0
  if (dailyRate <= 0 || !input.nights || input.nights <= 0) return null

  const quote = computeQuote({
    dailyRate,
    weeklyRate: input.weeklyRate,
    monthlyRate: input.monthlyRate,
    days: input.nights,
    locationFee: 0,
    extras: input.extras.map((e) => ({ id: e.extra_id, name: e.name, pricing_type: e.pricing_type, price: e.unit_price })),
    card: false,
    surchargeRate: null,
  })
  return {
    nights: input.nights,
    dailyRate,
    longRate: quote.rental.weeks > 0 || quote.rental.months > 0,
    rental: quote.rentalCents / 100,
    extras: quote.extrasCents / 100,
    total: quote.subtotalCents / 100,
  }
}
