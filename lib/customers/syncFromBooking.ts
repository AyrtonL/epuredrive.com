import type { createClient } from '@/lib/supabase/server'
import { escapeIlike, phoneDigits, pickCustomerMatch, type CustomerCandidate } from './match'

type Supabase = Awaited<ReturnType<typeof createClient>>

export interface CustomerProfileInput {
  customer_name: string | null
  customer_email: string | null
  customer_phone: string | null
  customer_dob?: string | null
  customer_address?: string | null
  customer_zip?: string | null
  license_number?: string | null
  license_state?: string | null
  license_country?: string | null
  license_expiration_date?: string | null
  license_photo_path?: string | null
  insurance_provider?: string | null
  insurance_policy_number?: string | null
  insurance_expiration_date?: string | null
}

/** Booking field → customers column, for the optional profile data. */
const PROFILE_COLUMNS: ReadonlyArray<[keyof CustomerProfileInput, string]> = [
  ['customer_dob', 'dob'],
  ['customer_address', 'address'],
  ['customer_zip', 'zip_code'],
  ['license_number', 'license_number'],
  ['license_state', 'license_state'],
  ['license_country', 'license_country'],
  ['license_expiration_date', 'license_expiration_date'],
  ['license_photo_path', 'license_photo_path'],
  ['insurance_provider', 'insurance_provider'],
  ['insurance_policy_number', 'insurance_policy_number'],
  ['insurance_expiration_date', 'insurance_expiration_date'],
]

const CANDIDATE_COLUMNS = 'id, name, email, phone'
const PHONE_SUFFIX_DIGITS = 4
const CANDIDATE_LIMIT = 20

/** Only non-blank values — a blank form field never clears a stored value. */
function profileUpdates(data: CustomerProfileInput): Record<string, string> {
  return Object.fromEntries(
    PROFILE_COLUMNS.flatMap(([field, column]) => {
      const value = data[field]?.trim()
      return value ? [[column, value]] : []
    })
  )
}

async function findCandidates(
  supabase: Supabase,
  tenantId: string,
  name: string,
  email: string | null,
  phone: string | null
): Promise<CustomerCandidate[]> {
  const base = () => supabase.from('customers').select(CANDIDATE_COLUMNS).eq('tenant_id', tenantId).limit(CANDIDATE_LIMIT)
  const digits = phoneDigits(phone)

  const queries = [
    base().ilike('name', escapeIlike(name)),
    email ? base().ilike('email', escapeIlike(email)) : null,
    // Phones are stored in mixed formats; narrow by the last digits, then
    // pickCustomerMatch compares the full normalized number.
    digits ? base().ilike('phone', `%${digits.slice(-PHONE_SUFFIX_DIGITS)}`) : null,
  ].filter((q) => q !== null)

  const results = await Promise.all(queries)
  const failed = results.find((r) => r.error)
  if (failed?.error) throw new Error(`customer lookup failed: ${failed.error.message}`)

  const byId = new Map<string, CustomerCandidate>()
  results.forEach((r) => (r.data ?? []).forEach((c) => byId.set(c.id, c)))
  return Array.from(byId.values())
}

/**
 * Sync a booking's customer info into the tenant's customers roster so the
 * next booking can reuse it (BookingModal's customer search autofills from
 * here). Updates the matching customer — email → phone → name, see
 * pickCustomerMatch — or inserts a new one. Throws on DB errors; callers
 * decide whether that should block the booking (it should not).
 */
export async function upsertCustomerFromBooking(
  supabase: Supabase,
  tenantId: string,
  data: CustomerProfileInput
): Promise<void> {
  const name = data.customer_name?.trim()
  if (!name) return

  const email = data.customer_email?.trim() || null
  const phone = data.customer_phone?.trim() || null

  const candidates = await findCandidates(supabase, tenantId, name, email, phone)
  const existing = pickCustomerMatch(candidates, { name, email, phone })
  const profile = profileUpdates(data)

  if (existing) {
    const updates = {
      name,
      ...profile,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
    }
    const { error } = await supabase.from('customers').update(updates).eq('id', existing.id).eq('tenant_id', tenantId)
    if (error) throw new Error(`customer update failed: ${error.message}`)
    return
  }

  const { error } = await supabase.from('customers').insert({ name, email, phone, tenant_id: tenantId, ...profile })
  if (error) throw new Error(`customer insert failed: ${error.message}`)
}
