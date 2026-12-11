// lib/insurance/shared.ts — pieces of the renter-insurance flow that are safe
// in the browser (no secrets, no Node APIs).

/** Private bucket (PII, signed URLs only), shared with license photos. */
export const INSURANCE_BUCKET = 'license-photos'

export const INSURANCE_CARD_MAX_BYTES = 10 * 1024 * 1024
export const INSURANCE_CARD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/** Fixed storage path of a booking's insurance card photo. */
export function insuranceCardPath(tenantId: string, reservationId: string): string {
  return `${tenantId}/insurance/${reservationId}`
}

/** YYYY-MM-DD check that tolerates a missing value. */
export function isIsoDate(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T00:00:00Z'))
}

/**
 * Does the policy stay active until the car comes back? The same "adequacy"
 * idea Modives sells, limited to what a card shows: the expiration date.
 * Unknown dates are not treated as a problem.
 */
export function coversRental(expiration: string | null | undefined, returnDate: string | null | undefined): boolean {
  if (!isIsoDate(expiration) || !isIsoDate(returnDate)) return true
  return expiration >= returnDate
}

export type InsuranceState = 'missing' | 'received' | 'expires_early'

export function insuranceState(r: {
  insurance_provider: string | null
  insurance_policy_number: string | null
  insurance_expiration_date: string | null
  return_date: string | null
}): InsuranceState {
  if (!r.insurance_provider?.trim() || !r.insurance_policy_number?.trim()) return 'missing'
  return coversRental(r.insurance_expiration_date, r.return_date) ? 'received' : 'expires_early'
}
