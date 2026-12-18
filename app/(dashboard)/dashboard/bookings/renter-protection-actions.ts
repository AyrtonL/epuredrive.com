'use server'

import { revalidatePath } from 'next/cache'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { getStripe } from '@/lib/stripe'
import {
  RENTER_PROTECTION_TENANT_COLUMNS,
  canUseRenterProtection,
  depositHoldCents,
  identityStatusFromStripe,
  placeDepositHold,
  retrieveIdentitySession,
  type RenterProtectionTenant,
} from '@/lib/stripe/renter-protection'
import { requestIdentityVerification } from '@/lib/stripe/identity-request'
import { getInsuranceLink, requestRenterInsurance } from '@/lib/insurance/request'
import { INSURANCE_BUCKET, insuranceCardPath } from '@/lib/insurance/shared'

type Result = { error: string | null; message?: string; link?: string }

const RESERVATION_COLUMNS =
  'id, tenant_id, booking_code, security_deposit, stripe_customer_id, stripe_payment_method_id, identity_session_id, identity_status, deposit_hold_intent_id, deposit_hold_status, deposit_hold_amount'

async function load(reservationId: string) {
  const { supabase, tenantId } = await requireTenantId()
  const [{ data: tenantRow }, { data: reservation }] = await Promise.all([
    supabase.from('tenants').select(RENTER_PROTECTION_TENANT_COLUMNS).eq('id', tenantId).single(),
    supabase.from('reservations').select(RESERVATION_COLUMNS).eq('id', reservationId).eq('tenant_id', tenantId).single(),
  ])
  const tenant = tenantRow as RenterProtectionTenant | null
  return { supabase, tenantId, tenant, reservation }
}

function stripeMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

const PLAN_ERROR = 'ID verification and deposit holds are part of the Pro plan.'

export async function sendIdentityLink(reservationId: string): Promise<Result> {
  const { supabase, tenantId, tenant, reservation } = await load(reservationId)
  if (!reservation) return { error: 'Booking not found' }
  if (!canUseRenterProtection(tenant)) return { error: PLAN_ERROR }
  if (!tenant?.stripe_account_id) return { error: 'Connect Stripe in Settings > Payments first.' }

  const result = await requestIdentityVerification(supabase, tenantId, reservationId)
  revalidatePath('/dashboard/bookings')
  return result.error
    ? { error: result.error, link: result.link }
    : { error: null, message: 'Verification link emailed to the renter.', link: result.link }
}

export async function refreshRenterProtection(reservationId: string): Promise<Result> {
  const { supabase, tenantId, tenant, reservation } = await load(reservationId)
  if (!reservation) return { error: 'Booking not found' }
  const stripe = getStripe()
  if (!stripe || !tenant?.stripe_account_id) return { error: null }

  const update: Record<string, unknown> = {}
  try {
    if (reservation.identity_session_id) {
      const session = await retrieveIdentitySession(stripe, tenant.stripe_account_id, reservation.identity_session_id)
      const status = identityStatusFromStripe(session.status)
      if (status !== reservation.identity_status) {
        update.identity_status = status
        if (status === 'verified') update.identity_verified_at = new Date().toISOString()
      }
    }
    if (reservation.deposit_hold_intent_id && reservation.deposit_hold_status === 'held') {
      const intent = await stripe.paymentIntents.retrieve(
        reservation.deposit_hold_intent_id, {}, { stripeAccount: tenant.stripe_account_id },
      )
      if (intent.status === 'canceled') update.deposit_hold_status = 'expired'
      if (intent.status === 'succeeded') {
        update.deposit_hold_status = 'captured'
        update.deposit_captured_amount = intent.amount_received / 100
      }
    }
  } catch (err: unknown) {
    return { error: stripeMessage(err, 'Could not reach Stripe') }
  }

  if (Object.keys(update).length > 0) {
    await supabase.from('reservations').update(update).eq('id', reservationId).eq('tenant_id', tenantId)
    revalidatePath('/dashboard/bookings')
  }
  return { error: null }
}

export async function holdDeposit(reservationId: string, amount?: number): Promise<Result> {
  const { supabase, tenant, reservation } = await load(reservationId)
  if (!reservation) return { error: 'Booking not found' }
  if (!canUseRenterProtection(tenant)) return { error: PLAN_ERROR }
  const stripe = getStripe()
  if (!stripe || !tenant?.stripe_account_id) return { error: 'Connect Stripe in Settings > Payments first.' }
  if (reservation.deposit_hold_status === 'held') return { error: 'A deposit is already held for this booking.' }

  const fallback = Number(reservation.deposit_hold_amount ?? reservation.security_deposit ?? 0) * 100 || depositHoldCents(tenant)
  const cents = amount !== undefined ? Math.round(amount * 100) : Math.round(fallback)
  if (!Number.isFinite(cents) || cents < 50) return { error: 'Enter a deposit of at least $0.50.' }
  if (cents > 1_000_000) return { error: 'The deposit can be at most $10,000.' }

  const result = await placeDepositHold(supabase, stripe, tenant.stripe_account_id, reservation, cents)
  revalidatePath('/dashboard/bookings')
  return result.ok
    ? { error: null, message: `$${result.amount.toFixed(2)} is now held on the renter's card.` }
    : { error: result.error }
}

export async function releaseDeposit(reservationId: string): Promise<Result> {
  const { supabase, tenantId, tenant, reservation } = await load(reservationId)
  if (!reservation?.deposit_hold_intent_id || reservation.deposit_hold_status !== 'held') {
    return { error: 'There is no active hold on this booking.' }
  }
  const stripe = getStripe()
  if (!stripe || !tenant?.stripe_account_id) return { error: 'Stripe is not connected.' }
  try {
    await stripe.paymentIntents.cancel(reservation.deposit_hold_intent_id, {}, { stripeAccount: tenant.stripe_account_id })
  } catch (err: unknown) {
    return { error: stripeMessage(err, 'Could not release the hold') }
  }
  await supabase
    .from('reservations')
    .update({ deposit_hold_status: 'released', deposit_captured_amount: null })
    .eq('id', reservationId)
    .eq('tenant_id', tenantId)
  revalidatePath('/dashboard/bookings')
  return { error: null, message: 'Hold released. The renter is not charged.' }
}

export async function captureDeposit(reservationId: string, amount: number): Promise<Result> {
  const { supabase, tenantId, tenant, reservation } = await load(reservationId)
  if (!reservation?.deposit_hold_intent_id || reservation.deposit_hold_status !== 'held') {
    return { error: 'There is no active hold on this booking.' }
  }
  const held = Math.round(Number(reservation.deposit_hold_amount ?? 0) * 100)
  const cents = Math.round(amount * 100)
  if (!Number.isFinite(cents) || cents < 50) return { error: 'Enter at least $0.50 to charge.' }
  if (held > 0 && cents > held) return { error: `You can charge at most the $${(held / 100).toFixed(2)} held.` }

  const stripe = getStripe()
  if (!stripe || !tenant?.stripe_account_id) return { error: 'Stripe is not connected.' }
  try {
    // Capturing less than the hold releases the rest automatically.
    await stripe.paymentIntents.capture(
      reservation.deposit_hold_intent_id,
      { amount_to_capture: cents },
      { stripeAccount: tenant.stripe_account_id },
    )
  } catch (err: unknown) {
    return { error: stripeMessage(err, 'Could not charge the deposit') }
  }
  await supabase
    .from('reservations')
    .update({ deposit_hold_status: 'captured', deposit_captured_amount: cents / 100 })
    .eq('id', reservationId)
    .eq('tenant_id', tenantId)
  revalidatePath('/dashboard/bookings')
  const rest = held > cents ? ` The other $${((held - cents) / 100).toFixed(2)} was released.` : ''
  return { error: null, message: `Charged $${(cents / 100).toFixed(2)} from the deposit.${rest}` }
}

// ── Renter's own insurance (link like the ID check, no Stripe needed) ──────

export async function sendInsuranceLink(reservationId: string): Promise<Result> {
  const { supabase, tenantId } = await requireTenantId()
  const result = await requestRenterInsurance(supabase, tenantId, reservationId)
  return result.error
    ? { error: result.error, link: result.link }
    : { error: null, message: 'Insurance link emailed to the renter.', link: result.link }
}

export async function copyInsuranceLink(reservationId: string): Promise<Result> {
  const { supabase, tenantId } = await requireTenantId()
  const { data: reservation } = await supabase
    .from('reservations')
    .select('id')
    .eq('id', reservationId)
    .eq('tenant_id', tenantId)
    .single()
  if (!reservation) return { error: 'Booking not found' }
  const result = await getInsuranceLink(supabase, tenantId, reservationId)
  return result.error ? { error: result.error } : { error: null, link: result.link }
}

/** Short-lived link to the renter's insurance card photo, or null if none yet. */
export async function getInsuranceCardUrl(reservationId: string): Promise<{ url: string | null }> {
  const { supabase, tenantId } = await requireTenantId()
  const path = insuranceCardPath(tenantId, reservationId)
  const { data: files } = await supabase.storage
    .from(INSURANCE_BUCKET)
    .list(`${tenantId}/insurance`, { search: reservationId, limit: 1 })
  if (!files?.some((f) => f.name === reservationId)) return { url: null }
  const { data } = await supabase.storage.from(INSURANCE_BUCKET).createSignedUrl(path, 60 * 10)
  return { url: data?.signedUrl ?? null }
}

/** Save (or clear) the Bonzah policy number on a booking, typed by the operator. */
export async function saveBonzahPolicyNumber(reservationId: string, policyNumber: string): Promise<Result> {
  const { supabase, tenantId } = await requireTenantId()
  const value = policyNumber.trim().slice(0, 80) || null
  const { error } = await supabase
    .from('reservations')
    .update({ bonzah_policy_number: value })
    .eq('id', reservationId)
    .eq('tenant_id', tenantId)
  if (error) return { error: error.message }
  revalidatePath('/dashboard/bookings')
  return { error: null, message: value ? 'Bonzah policy saved. Check it in your Bonzah partner portal before pickup.' : 'Bonzah policy removed.' }
}
