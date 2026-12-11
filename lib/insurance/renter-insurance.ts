// lib/insurance/renter-insurance.ts
//
// Renter's own auto insurance, collected through a link like the ID check:
// the operator sends it from a booking, the renter enters their carrier,
// policy number and expiration and photographs their insurance card.
//
// No extra columns are needed: the link is signed (HMAC of the reservation
// id), the details go into the reservation's existing insurance_* columns and
// the card photo lives in the private license-photos bucket at a fixed path.

import crypto from 'crypto'

export * from './shared'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function secret(): string | null {
  return process.env.INSURANCE_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null
}

function sign(reservationId: string, key: string): string {
  return crypto.createHmac('sha256', key).update(`renter-insurance:${reservationId}`).digest('hex')
}

/** `reservationId.signature` — unguessable without the server secret. */
export function insuranceToken(reservationId: string): string {
  const key = secret()
  if (!key) throw new Error('Insurance links are not configured')
  return `${reservationId}.${sign(reservationId, key)}`
}

/** The reservation id inside a valid token, or null. */
export function verifyInsuranceToken(token: string): string | null {
  const dot = token.lastIndexOf('.')
  if (dot === -1) return null
  const reservationId = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  if (!UUID.test(reservationId) || !/^[a-f0-9]{64}$/.test(sig)) return null
  const key = secret()
  if (!key) return null
  const expected = Buffer.from(sign(reservationId, key), 'hex')
  const actual = Buffer.from(sig, 'hex')
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null
  return reservationId
}

export function insuranceLink(appUrl: string, slug: string, token: string): string {
  return `${appUrl}/sites/${encodeURIComponent(slug)}/insurance/${token}`
}
