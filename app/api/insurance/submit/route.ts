/**
 * POST /api/insurance/submit  { token, provider, policyNumber, expirationDate }
 * Saves the renter's insurance on the booking (and the customer profile) once
 * the card photo is uploaded. Refuses a policy that ends before the car is due
 * back, so the operator never gets a card that won't cover the rental.
 *
 * POST { token, bonzahPolicyNumber } instead records a Bonzah policy the
 * renter bought on Bonzah's site (companies that offer Bonzah only). No card
 * photo: the operator checks the policy in Bonzah's partner portal.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { rateLimit } from '@/lib/rate-limit'
import { loadInsuranceReservation } from '@/lib/insurance/load'
import { INSURANCE_BUCKET, coversRental, insuranceCardPath, isIsoDate } from '@/lib/insurance/renter-insurance'
import { upsertCustomerFromBooking } from '@/lib/customers/syncFromBooking'
import { loadBonzahSettings } from '@/lib/insurance/bonzah'

export const dynamic = 'force-dynamic'

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'insurance-submit', { windowMs: 60_000, max: 10 })
  if (limited) return limited

  const body = await request.json().catch(() => null)
  const token = clean(body?.token, 200)

  const bonzahPolicyNumber = clean(body?.bonzahPolicyNumber, 80)
  if (bonzahPolicyNumber) return saveBonzahPolicy(token, bonzahPolicyNumber)
  const provider = clean(body?.provider, 120)
  const policyNumber = clean(body?.policyNumber, 80)
  const expirationDate = clean(body?.expirationDate, 10)

  if (!provider || !policyNumber || !isIsoDate(expirationDate)) {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const { reservation, open } = await loadInsuranceReservation(supabase, token)
  if (!reservation) return NextResponse.json({ error: 'invalid_link' }, { status: 404 })
  if (!open) return NextResponse.json({ error: 'closed' }, { status: 409 })

  if (!coversRental(expirationDate, reservation.return_date)) {
    return NextResponse.json({ error: 'expires_early' }, { status: 422 })
  }

  // The card photo has to be there before the details count as received.
  const path = insuranceCardPath(reservation.tenant_id, reservation.id)
  const folder = path.slice(0, path.lastIndexOf('/'))
  const { data: files } = await supabase.storage
    .from(INSURANCE_BUCKET)
    .list(folder, { search: reservation.id, limit: 1 })
  if (!files?.some((f) => f.name === reservation.id)) {
    return NextResponse.json({ error: 'card_missing' }, { status: 400 })
  }

  const { error } = await supabase
    .from('reservations')
    .update({
      insurance_provider: provider,
      insurance_policy_number: policyNumber,
      insurance_expiration_date: expirationDate,
    })
    .eq('id', reservation.id)
    .eq('tenant_id', reservation.tenant_id)
  if (error) {
    console.error('[insurance/submit]', error.message)
    return NextResponse.json({ error: 'save_failed' }, { status: 500 })
  }

  // Keep it on the customer profile too, so repeat bookings show it.
  try {
    await upsertCustomerFromBooking(supabase as never, reservation.tenant_id, {
      customer_name: reservation.customer_name,
      customer_email: reservation.customer_email,
      customer_phone: reservation.customer_phone,
      insurance_provider: provider,
      insurance_policy_number: policyNumber,
      insurance_expiration_date: expirationDate,
    })
  } catch (err: unknown) {
    console.error('[insurance/submit] customer sync', err instanceof Error ? err.message : err)
  }

  return NextResponse.json({ ok: true })
}

async function saveBonzahPolicy(token: string, policyNumber: string) {
  const supabase = createAdminClient()
  const { reservation, open } = await loadInsuranceReservation(supabase, token)
  if (!reservation) return NextResponse.json({ error: 'invalid_link' }, { status: 404 })
  if (!open) return NextResponse.json({ error: 'closed' }, { status: 409 })

  if (!(await loadBonzahSettings(supabase, reservation.tenant_id)).enabled) return NextResponse.json({ error: 'generic' }, { status: 400 })

  const { error } = await supabase
    .from('reservations')
    .update({ bonzah_policy_number: policyNumber, bonzah_requested: true })
    .eq('id', reservation.id)
    .eq('tenant_id', reservation.tenant_id)
  if (error) {
    console.error('[insurance/submit] bonzah', error.message)
    return NextResponse.json({ error: 'save_failed' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
