// Pure helpers for matching a booking's customer to an existing row in the
// tenant's customers roster. Kept free of Supabase so they are unit-testable.

export interface CustomerIdentity {
  name: string
  email: string | null
  phone: string | null
}

export interface CustomerCandidate {
  id: string
  name: string | null
  email: string | null
  phone: string | null
}

const MIN_PHONE_DIGITS = 7

export function normalizeEmail(email: string | null | undefined): string | null {
  const e = email?.trim().toLowerCase()
  return e ? e : null
}

export function normalizeName(name: string | null | undefined): string | null {
  const n = name?.trim().replace(/\s+/g, ' ').toLowerCase()
  return n ? n : null
}

/** Digits only, US country code dropped; null when too short to identify anyone. */
export function phoneDigits(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  const local = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
  return local.length >= MIN_PHONE_DIGITS ? local : null
}

/** Escape LIKE wildcards so `.ilike()` compares literally (emails often contain `_`). */
export function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

/** A candidate field "agrees" when it is blank or equal to the booking's value. */
function agrees(candidateValue: string | null, bookingValue: string | null): boolean {
  return candidateValue === null || bookingValue === null || candidateValue === bookingValue
}

/**
 * Pick the roster row this booking belongs to.
 * Priority: email → phone → name. A weaker match is only accepted when the
 * row has no conflicting stronger identifier (e.g. a phone match whose row
 * carries a different email is a different person, such as a spouse).
 */
export function pickCustomerMatch(
  candidates: readonly CustomerCandidate[],
  identity: CustomerIdentity
): CustomerCandidate | null {
  const email = normalizeEmail(identity.email)
  const phone = phoneDigits(identity.phone)
  const name = normalizeName(identity.name)

  const rows = candidates.map((c) => ({
    row: c,
    email: normalizeEmail(c.email),
    phone: phoneDigits(c.phone),
    name: normalizeName(c.name),
  }))

  if (email) {
    const hit = rows.find((r) => r.email === email)
    if (hit) return hit.row
  }

  if (phone) {
    const hit = rows.find((r) => r.phone === phone && agrees(r.email, email))
    if (hit) return hit.row
  }

  if (name) {
    const hit = rows.find((r) => r.name === name && agrees(r.email, email) && agrees(r.phone, phone))
    if (hit) return hit.row
  }

  return null
}
