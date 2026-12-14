// lib/booking/priceLines.ts
//
// Itemized price for the public booking widget. Built on computeQuote so the
// customer sees exactly what the server will charge, line by line.

import { computeQuote, type DbExtra } from '@/lib/booking/quote'
import { getCardSurchargeRate } from '@/lib/pricing/cardSurcharge'
import { taxLineLabel, type BookingTax } from '@/lib/pricing/taxes'
import { siteDict, siteLocale, type SiteLang } from '@/lib/i18n/site'

export interface PriceLine {
  label: string
  cents: number
}

export interface PriceLinesInput {
  dailyRate: number
  weeklyRate?: number | null
  monthlyRate?: number | null
  days: number
  location: { label: string; fee: number } | null
  extras: readonly DbExtra[]
  card: boolean
  surchargeRate: number | null
  /** The company's taxes charged on bookings (Settings > Taxes). */
  taxes?: readonly BookingTax[] | null
  /** Language of the line labels (the public site's EN/ES switch). */
  lang?: SiteLang
}

export function buildPriceLines(input: PriceLinesInput): { lines: PriceLine[]; totalCents: number } {
  const lang = input.lang ?? 'en'
  const t = siteDict(lang)
  const dollars = (n: number): string => `$${n.toLocaleString(siteLocale(lang), { maximumFractionDigits: 2 })}`
  const dayWord = t.days
  const quote = computeQuote({
    dailyRate: input.dailyRate,
    weeklyRate: input.weeklyRate,
    monthlyRate: input.monthlyRate,
    days: input.days,
    locationFee: input.location?.fee ?? 0,
    extras: input.extras,
    card: input.card,
    surchargeRate: input.surchargeRate,
    taxes: input.taxes,
  })

  const r = quote.rental
  const rentalLabel = r.months === 0 && r.weeks === 0
    ? `${dollars(input.dailyRate)} × ${dayWord(input.days)}`
    : [
        r.months > 0 ? t.monthsCount(r.months) : null,
        r.weeks > 0 ? t.weeksCount(r.weeks) : null,
        r.days > 0 ? dayWord(r.days) : null,
      ].filter(Boolean).join(' + ')
  const lines: PriceLine[] = [{ label: rentalLabel, cents: quote.rentalCents }]
  if (input.location && quote.locationCents > 0) {
    lines.push({ label: input.location.label, cents: quote.locationCents })
  }
  for (const e of quote.extras) {
    const label = e.pricing_type === 'per_day'
      ? `${e.name} (${dollars(e.unit_price)} × ${dayWord(e.quantity)})`
      : e.name
    lines.push({ label, cents: Math.round(e.subtotal * 100) })
  }
  for (const t of quote.taxLines) {
    lines.push({ label: taxLineLabel(t), cents: Math.round(t.amount * 100) })
  }
  if (quote.surchargeCents > 0) {
    const pct = (getCardSurchargeRate(input.surchargeRate) * 100).toLocaleString(siteLocale(lang), { maximumFractionDigits: 2 })
    lines.push({ label: t.cardFee(pct), cents: quote.surchargeCents })
  }
  return { lines, totalCents: quote.totalCents }
}
