// lib/booking/duplicate.ts
//
// "Duplicate reservation": builds a pre-filled draft for the NEXT rental
// period of an existing booking (e.g. a monthly renter being extended
// month-by-month). The draft only carries fields that make sense to repeat —
// customer, documents, car, price — never identity, agreement, payment or
// vehicle-state fields, so the copy is a genuinely new booking.

import type { Reservation } from '@/lib/supabase/types'

/** Sources that are synced from an external platform; a hand-made copy isn't. */
const PLATFORM_SOURCES = new Set(['turo', 'upcar'])

export interface Period {
  pickup: string
  return: string
}

function parseIsoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const d = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
}

function addMonths(d: Date, months: number, anchorDay: number): Date {
  const total = d.getUTCMonth() + months
  const year = d.getUTCFullYear() + Math.floor(total / 12)
  const month = ((total % 12) + 12) % 12
  const day = Math.min(anchorDay, daysInMonth(year, month))
  return new Date(Date.UTC(year, month, day))
}

/**
 * The period right after [pickup, return]: starts when the original ends and
 * lasts as long. Whole-month rentals (same day-of-month) roll by calendar
 * month so Jan 15→Feb 15 becomes Feb 15→Mar 15, not a fixed day count.
 */
export function nextPeriod(pickup: string | null, ret: string | null): Period | null {
  if (!pickup || !ret) return null
  const p = parseIsoDate(pickup)
  const r = parseIsoDate(ret)
  if (!p || !r || r < p) return null

  const months = (r.getUTCFullYear() - p.getUTCFullYear()) * 12 + (r.getUTCMonth() - p.getUTCMonth())
  const isWholeMonths = months > 0 && addMonths(p, months, p.getUTCDate()).getTime() === r.getTime()

  const newReturn = isWholeMonths
    ? addMonths(r, months, p.getUTCDate())
    : new Date(r.getTime() + (r.getTime() - p.getTime()))

  return { pickup: toIsoDate(r), return: toIsoDate(newReturn) }
}

/** Pre-filled form data for a new booking that continues `r`. */
export function buildDuplicateDraft(r: Readonly<Reservation>): Partial<Reservation> {
  const period = nextPeriod(r.pickup_date, r.return_date)
  const source = r.source && !PLATFORM_SOURCES.has(r.source) ? r.source : 'admin'

  return {
    car_id: r.car_id,
    customer_name: r.customer_name,
    customer_email: r.customer_email,
    customer_phone: r.customer_phone,
    customer_dob: r.customer_dob,
    customer_address: r.customer_address,
    customer_zip: r.customer_zip,
    license_number: r.license_number,
    license_state: r.license_state,
    license_expiration_date: r.license_expiration_date,
    license_photo_path: r.license_photo_path,
    insurance_provider: r.insurance_provider,
    insurance_policy_number: r.insurance_policy_number,
    insurance_expiration_date: r.insurance_expiration_date,
    second_driver_name: r.second_driver_name,
    second_driver_license_number: r.second_driver_license_number,
    second_driver_license_state: r.second_driver_license_state,
    second_driver_license_expiration_date: r.second_driver_license_expiration_date,
    second_driver_license_photo_path: r.second_driver_license_photo_path,
    pickup_date: period?.pickup ?? null,
    pickup_time: r.return_time ?? r.pickup_time,
    return_date: period?.return ?? null,
    return_time: r.return_time,
    pickup_location: r.pickup_location,
    return_location: r.return_location,
    total_amount: r.total_amount,
    security_deposit: r.security_deposit,
    surcharge: r.surcharge,
    delivery_fee: r.delivery_fee,
    tax_amount: r.tax_amount ?? null,
    tax_lines: r.tax_lines ?? null,
    payment_method: r.payment_method,
    extras: r.extras,
    notes: r.notes,
    status: 'pending',
    source,
  }
}
