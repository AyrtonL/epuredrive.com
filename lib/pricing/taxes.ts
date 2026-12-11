// lib/pricing/taxes.ts
//
// Taxes an operator charges on top of a booking (sales tax, county surtax,
// a per-day rental surcharge...). Configured per tenant in Settings > Taxes
// (table tax_settings, rows with charge_on_bookings = true).
//
// Shown to the renter as separate lines on top of the price (not included
// in it). Order:
//   1. fixed fees: per_day (optionally capped at max_days) and flat.
//   2. percent taxes, on the parts they apply to. A percent tax that applies
//      to "all" also taxes the fixed fees from step 1 (Florida's $2/day
//      rental surcharge is itself subject to sales tax).
// Every line is rounded to the cent on its own.

export type TaxCalcType = 'percent' | 'per_day' | 'flat'
export type TaxScope = 'all' | 'rental' | 'service' | 'addon'

export const TAX_CALC_TYPES: readonly TaxCalcType[] = ['percent', 'per_day', 'flat']
export const TAX_SCOPES: readonly TaxScope[] = ['all', 'rental', 'service', 'addon']

export interface BookingTax {
  id?: string
  name: string
  calc_type: TaxCalcType
  /** Decimal, 0.06 = 6%. Only for calc_type 'percent'. */
  rate: number | string | null
  /** Dollars. Only for 'per_day' and 'flat'. */
  amount: number | string | null
  /** Only for 'per_day': charge at most this many days. */
  max_days: number | null
  /** Only for 'percent': rental, service (pickup/delivery fee), addon (extras) or all. */
  applies_to: TaxScope | string
}

/** One tax line as stored on the reservation (reservations.tax_lines). */
export interface TaxLine {
  name: string
  calc_type: TaxCalcType
  rate: number | null
  amount: number
}

export interface TaxBase {
  rentalCents: number
  /** Pickup / delivery fee. */
  serviceCents: number
  extrasCents: number
  days: number
}

export interface TaxResult {
  lines: TaxLine[]
  totalCents: number
}

const num = (v: unknown): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function scopeCents(scope: string, base: TaxBase): number {
  switch (scope) {
    case 'rental': return base.rentalCents
    case 'service': return base.serviceCents
    case 'addon': return base.extrasCents
    default: return base.rentalCents + base.serviceCents + base.extrasCents
  }
}

export function computeTaxes(base: TaxBase, taxes: readonly BookingTax[] | null | undefined): TaxResult {
  if (!taxes || taxes.length === 0) return { lines: [], totalCents: 0 }
  const days = Math.max(0, Math.floor(num(base.days)))
  const lines: TaxLine[] = []
  let fixedCents = 0

  for (const t of taxes) {
    if (t.calc_type !== 'per_day' && t.calc_type !== 'flat') continue
    const unitCents = Math.round(num(t.amount) * 100)
    if (unitCents <= 0) continue
    const cap = t.max_days != null && num(t.max_days) > 0 ? Math.floor(num(t.max_days)) : null
    const qty = t.calc_type === 'flat' ? 1 : cap != null ? Math.min(days, cap) : days
    const cents = unitCents * qty
    if (cents <= 0) continue
    fixedCents += cents
    lines.push({ name: t.name, calc_type: t.calc_type, rate: null, amount: cents / 100 })
  }

  for (const t of taxes) {
    if (t.calc_type !== 'percent') continue
    const rate = num(t.rate)
    if (rate <= 0) continue
    const taxable = scopeCents(t.applies_to, base) + (t.applies_to === 'all' ? fixedCents : 0)
    const cents = Math.round(taxable * rate)
    if (cents <= 0) continue
    lines.push({ name: t.name, calc_type: 'percent', rate, amount: cents / 100 })
  }

  const totalCents = lines.reduce((s, l) => s + Math.round(l.amount * 100), 0)
  return { lines, totalCents }
}

const pctText = (rate: number): string =>
  `${(rate * 100).toLocaleString('en-US', { maximumFractionDigits: 3 })}%`

/** "6%", "$2.00/day (max 30 days)", "$10.00 per rental". */
export function describeTax(
  t: Pick<BookingTax, 'calc_type' | 'rate' | 'amount' | 'max_days'>,
  lang: 'en' | 'es' = 'en',
): string {
  if (t.calc_type === 'percent') return pctText(num(t.rate))
  const money = `$${num(t.amount).toFixed(2)}`
  if (t.calc_type === 'flat') return lang === 'es' ? `${money} por reserva` : `${money} per rental`
  const cap = t.max_days ? (lang === 'es' ? ` (máx. ${t.max_days} días)` : ` (max ${t.max_days} days)`) : ''
  return `${money}/${lang === 'es' ? 'día' : 'day'}${cap}`
}

/** Label for a tax line on a receipt: "Sales tax (6%)", "Rental surcharge". */
export function taxLineLabel(l: TaxLine): string {
  return l.calc_type === 'percent' && l.rate != null ? `${l.name} (${pctText(l.rate)})` : l.name
}

/** Validates tax_lines read back from JSON (Stripe metadata, jsonb). */
export function parseTaxLines(raw: unknown): TaxLine[] {
  let value = raw
  if (typeof value === 'string') {
    try { value = JSON.parse(value) } catch { return [] }
  }
  if (!Array.isArray(value)) return []
  return value.flatMap((l): TaxLine[] => {
    if (!l || typeof l !== 'object') return []
    const o = l as Record<string, unknown>
    const calc = o.calc_type
    if (typeof o.name !== 'string' || (calc !== 'percent' && calc !== 'per_day' && calc !== 'flat')) return []
    return [{ name: o.name.slice(0, 100), calc_type: calc, rate: o.rate == null ? null : num(o.rate), amount: num(o.amount) }]
  })
}
