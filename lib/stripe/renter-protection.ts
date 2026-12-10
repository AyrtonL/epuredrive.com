/**
 * Renter protection on the operator's own (connected) Stripe account:
 *
 * - ID verification: a Stripe Identity VerificationSession (driver's license
 *   + matching live selfie). The renter opens it from an emailed link
 *   (/api/identity/start?token=...). Stripe bills the verification to the
 *   operator's Stripe account, and the operator must have Identity activated
 *   there.
 * - Deposit hold: the card used at online checkout is saved to a Stripe
 *   customer on the connected account, and on pickup day a manual-capture
 *   PaymentIntent holds the deposit. The operator releases it or captures part
 *   or all of it after the return. Card networks drop uncaptured holds after
 *   about 7 days; Stripe then cancels the intent and we mark it 'expired'.
 *
 * Both are Pro-and-up features (trial and complimentary accounts count as Max).
 */
import type Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getEffectivePlan, isPlanAtLeast, type PlanAccess } from '@/lib/plan/effective-plan'

export const RENTER_PROTECTION_MIN_PLAN = 'pro'

export function canUseRenterProtection(tenant: PlanAccess | null | undefined): boolean {
  return isPlanAtLeast(getEffectivePlan(tenant ?? null), RENTER_PROTECTION_MIN_PLAN)
}

/** Columns needed from `tenants` to decide and run renter protection. */
export const RENTER_PROTECTION_TENANT_COLUMNS =
  'id, slug, stripe_account_id, require_id_verification, deposit_hold_amount, plan, complimentary_access, trial_started_at'

export interface RenterProtectionTenant extends PlanAccess {
  id: string
  slug: string | null
  stripe_account_id: string | null
  require_id_verification: boolean | null
  deposit_hold_amount: number | string | null
}

export function depositHoldCents(tenant: Pick<RenterProtectionTenant, 'deposit_hold_amount'> | null | undefined): number {
  const amount = Number(tenant?.deposit_hold_amount ?? 0)
  if (!Number.isFinite(amount) || amount <= 0) return 0
  return Math.round(amount * 100)
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://epuredrive.com').replace(/\/$/, '')
}

/** Random, unguessable token for the renter's verification link. */
export function newIdentityToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function identityLink(token: string): string {
  return `${appUrl()}/api/identity/start?token=${encodeURIComponent(token)}`
}

// ── Identity ────────────────────────────────────────────────────────────

/** Maps a Stripe VerificationSession status onto reservations.identity_status. */
export function identityStatusFromStripe(status: string | null | undefined): string {
  switch (status) {
    case 'verified':
      return 'verified'
    case 'processing':
      return 'processing'
    case 'canceled':
      return 'canceled'
    case 'requires_input':
      return 'requires_input'
    default:
      return 'pending'
  }
}

export async function createIdentitySession(
  stripe: Stripe,
  stripeAccountId: string,
  params: { reservationId: string; tenantId: string; token: string; email?: string | null },
): Promise<{ id: string; url: string | null; status: string }> {
  const session = await stripe.identity.verificationSessions.create(
    {
      type: 'document',
      options: {
        document: {
          allowed_types: ['driving_license'],
          require_live_capture: true,
          require_matching_selfie: true,
        },
      },
      ...(params.email ? { provided_details: { email: params.email } } : {}),
      return_url: `${appUrl()}/api/identity/return?token=${encodeURIComponent(params.token)}`,
      metadata: { reservation_id: params.reservationId, tenant_id: params.tenantId },
    },
    { stripeAccount: stripeAccountId },
  )
  return { id: session.id, url: session.url ?? null, status: session.status }
}

export async function retrieveIdentitySession(
  stripe: Stripe,
  stripeAccountId: string,
  sessionId: string,
): Promise<{ id: string; url: string | null; status: string }> {
  const session = await stripe.identity.verificationSessions.retrieve(sessionId, {}, { stripeAccount: stripeAccountId })
  return { id: session.id, url: session.url ?? null, status: session.status }
}

// ── Deposit hold ────────────────────────────────────────────────────────

export interface DepositHoldTarget {
  id: string
  tenant_id: string | null
  booking_code?: string | null
  stripe_customer_id: string | null
  stripe_payment_method_id: string | null
}

export type DepositHoldResult =
  | { ok: true; intentId: string; amount: number }
  | { ok: false; error: string }

/**
 * Places a manual-capture hold for `amountCents` on the renter's saved card
 * and records the outcome on the reservation. Never throws.
 */
export async function placeDepositHold(
  supabase: SupabaseClient,
  stripe: Stripe,
  stripeAccountId: string,
  reservation: DepositHoldTarget,
  amountCents: number,
): Promise<DepositHoldResult> {
  const amount = amountCents / 100
  if (!reservation.stripe_customer_id || !reservation.stripe_payment_method_id) {
    const error = 'No saved card for this booking. Holds only work for bookings paid online by card.'
    await supabase
      .from('reservations')
      .update({ deposit_hold_status: 'failed', deposit_hold_error: error })
      .eq('id', reservation.id)
    return { ok: false, error }
  }
  try {
    const intent = await stripe.paymentIntents.create(
      {
        amount: amountCents,
        currency: 'usd',
        customer: reservation.stripe_customer_id,
        payment_method: reservation.stripe_payment_method_id,
        capture_method: 'manual',
        confirm: true,
        off_session: true,
        description: `Security deposit hold${reservation.booking_code ? ` — ${reservation.booking_code}` : ''}`,
        metadata: {
          kind: 'deposit_hold',
          reservation_id: reservation.id,
          tenant_id: reservation.tenant_id ?? '',
        },
      },
      { stripeAccount: stripeAccountId, idempotencyKey: `deposit-hold-${reservation.id}-${amountCents}-${new Date().toISOString().slice(0, 10)}` },
    )
    if (intent.status !== 'requires_capture') {
      // Not authorized (e.g. needs authentication the renter isn't here for).
      await stripe.paymentIntents.cancel(intent.id, {}, { stripeAccount: stripeAccountId }).catch(() => {})
      const error = `The card could not be held (status: ${intent.status}).`
      await supabase
        .from('reservations')
        .update({ deposit_hold_status: 'failed', deposit_hold_error: error })
        .eq('id', reservation.id)
      return { ok: false, error }
    }
    await supabase
      .from('reservations')
      .update({
        deposit_hold_intent_id: intent.id,
        deposit_hold_status: 'held',
        deposit_hold_amount: amount,
        deposit_captured_amount: null,
        deposit_hold_error: null,
      })
      .eq('id', reservation.id)
    return { ok: true, intentId: intent.id, amount }
  } catch (err: unknown) {
    const error = err instanceof Error ? err.message : 'The card could not be held.'
    await supabase
      .from('reservations')
      .update({ deposit_hold_status: 'failed', deposit_hold_error: error.slice(0, 500) })
      .eq('id', reservation.id)
    return { ok: false, error }
  }
}

/** Reads the customer and card from a completed Checkout payment. */
export async function savedCardFromPaymentIntent(
  stripe: Stripe,
  stripeAccountId: string,
  paymentIntentId: string,
): Promise<{ customerId: string | null; paymentMethodId: string | null }> {
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId, {}, { stripeAccount: stripeAccountId })
  const customerId = typeof intent.customer === 'string' ? intent.customer : intent.customer?.id ?? null
  const paymentMethodId =
    typeof intent.payment_method === 'string' ? intent.payment_method : intent.payment_method?.id ?? null
  return { customerId, paymentMethodId }
}

/** YYYY-MM-DD in the operator's (US Eastern) business day. */
export function todayEastern(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
