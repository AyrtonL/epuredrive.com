// lib/booking/rates.ts
//
// Rental price with optional weekly and monthly rates, the car's minimum
// rental length, and its daily mileage allowance. Shared by the public
// booking widget, the server-side quote and the dashboard so all three agree.

export interface CarRates {
  dailyRate: number
  /** Price for 7 days; null = no weekly rate */
  weeklyRate?: number | null
  /** Price for 30 days; null = no monthly rate */
  monthlyRate?: number | null
}

export interface RentalBreakdown {
  months: number
  weeks: number
  days: number
  cents: number
}

const positive = (n: number | null | undefined): number | null =>
  n != null && Number.isFinite(Number(n)) && Number(n) > 0 ? Number(n) : null

/**
 * Cheapest mix of monthly (30-day), weekly (7-day) and daily prices that
 * covers `days`. A block may cover more days than needed when that is
 * cheaper (6 days at $60/day costs more than a $300 week, so the renter pays
 * $300). With only a daily rate this is daily rate × days.
 */
export function rentalPrice(days: number, rates: CarRates): RentalBreakdown {
  const n = Math.max(0, Math.floor(days))
  const d = Math.round((positive(rates.dailyRate) ?? 0) * 100)
  const w = positive(rates.weeklyRate)
  const m = positive(rates.monthlyRate)
  const wc = w != null ? Math.round(w * 100) : null
  const mc = m != null ? Math.round(m * 100) : null
  if (wc == null && mc == null) return { months: 0, weeks: 0, days: n, cents: d * n }

  const cost: number[] = [0]
  const pick: Array<'d' | 'w' | 'm'> = ['d']
  for (let i = 1; i <= n; i++) {
    let best = cost[i - 1]! + d
    let how: 'd' | 'w' | 'm' = 'd'
    if (wc != null) {
      const c = cost[Math.max(0, i - 7)]! + wc
      if (c < best) { best = c; how = 'w' }
    }
    if (mc != null) {
      const c = cost[Math.max(0, i - 30)]! + mc
      if (c < best) { best = c; how = 'm' }
    }
    cost.push(best)
    pick.push(how)
  }
  let i = n
  let months = 0
  let weeks = 0
  let dayCount = 0
  while (i > 0) {
    const how = pick[i]!
    if (how === 'm') { months++; i = Math.max(0, i - 30) }
    else if (how === 'w') { weeks++; i = Math.max(0, i - 7) }
    else { dayCount++; i -= 1 }
  }
  return { months, weeks, days: dayCount, cents: cost[n]! }
}

/** Error text when a rental is shorter than the car's minimum, else null. */
export function minDaysError(days: number, minDays: number | null | undefined): string | null {
  const min = minDays != null && Number(minDays) > 1 ? Math.floor(Number(minDays)) : null
  if (min == null || days >= min) return null
  return `This vehicle has a ${min}-day minimum rental.`
}

export interface MileageInput {
  days: number
  /** Miles included per rental day; null = unlimited */
  milesPerDay: number | null | undefined
  /** Price per mile over the allowance */
  extraMileFee: number | null | undefined
  odometerOut: number | null | undefined
  odometerIn: number | null | undefined
}

export interface MileageResult {
  allowed: number
  driven: number | null
  extraMiles: number
  feeCents: number
}

/**
 * Miles allowed for the rental and, once both odometer readings are in, the
 * miles over the allowance and what they cost. Null when the car has
 * unlimited miles.
 */
export function mileageOverage(input: MileageInput): MileageResult | null {
  const perDay = positive(input.milesPerDay)
  if (perDay == null) return null
  const allowed = Math.round(perDay * Math.max(1, input.days))
  const out = input.odometerOut != null ? Number(input.odometerOut) : NaN
  const inn = input.odometerIn != null ? Number(input.odometerIn) : NaN
  if (!Number.isFinite(out) || !Number.isFinite(inn) || out <= 0 || inn <= 0 || inn < out) {
    return { allowed, driven: null, extraMiles: 0, feeCents: 0 }
  }
  const driven = Math.round(inn - out)
  const extraMiles = Math.max(0, driven - allowed)
  const fee = positive(input.extraMileFee) ?? 0
  return { allowed, driven, extraMiles, feeCents: Math.round(extraMiles * fee * 100) }
}
