/**
 * POST /api/stripe/connect-webhook
 * Handles Stripe Connect events from connected accounts (tenant payments).
 * Listens to: checkout.session.completed (rental payments), charge.refunded,
 *   identity.verification_session.* (renter ID checks) and
 *   payment_intent.canceled (security deposit holds that expired)
 * Requires: STRIPE_CONNECT_WEBHOOK_SECRET, SUPABASE_SERVICE_ROLE_KEY
 */

import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe, isStripeTestMode, stripeEnv } from '@/lib/stripe'
import crypto from 'crypto'
import { sendEmail } from '@/lib/email/resend'
import { dispatchWebhookEvent } from '@/lib/webhooks/dispatch'
import { createInAppNotification } from '@/lib/notifications/create'
import { generateBookingCode } from '@/lib/booking-code'
import {
  newBookingEmail,
  bookingConfirmedCustomerEmail,
  type TenantBrand,
} from '@/lib/email/templates/rentals'
import { carDisplayName } from '@/lib/utils/car-display-name'
import {
  RENTER_PROTECTION_TENANT_COLUMNS,
  canUseRenterProtection,
  depositHoldCents,
  identityStatusFromStripe,
  placeDepositHold,
  savedCardFromPaymentIntent,
  todayEastern,
  type RenterProtectionTenant,
} from '@/lib/stripe/renter-protection'
import { requestIdentityVerification } from '@/lib/stripe/identity-request'
import { parseTaxLines } from '@/lib/pricing/taxes'
import { emailLang } from '@/lib/email/lang'

const TENANT_BRAND_COLUMNS =
  'name, brand_name, slug, logo_url, owner_email, owner_phone, company_phone, whatsapp_phone, company_address'

interface TenantBrandRow {
  name: string | null
  brand_name: string | null
  slug: string | null
  logo_url: string | null
  owner_email: string | null
  owner_phone: string | null
  company_phone: string | null
  whatsapp_phone: string | null
  company_address: string | null
}

function rowToBrand(row: TenantBrandRow | null): TenantBrand {
  return {
    name: row?.brand_name || row?.name || 'Your Rental Company',
    logoUrl: row?.logo_url ?? null,
    email: row?.owner_email ?? null,
    phone: row?.company_phone || row?.whatsapp_phone || row?.owner_phone || null,
    address: row?.company_address ?? null,
  }
}

function verifySignature(rawBody: string, sigHeader: string, secret: string): void {
  const pairs = sigHeader.split(',').map(p => p.split('='))
  const timestamp = pairs.find(([k]) => k === 't')?.[1]
  const signatures = pairs.filter(([k]) => k === 'v1').map(([, v]) => v)

  if (!timestamp || !signatures.length) throw new Error('Invalid signature header')
  if (Math.abs(Date.now() / 1000 - parseInt(timestamp)) > 300) throw new Error('Timestamp too old')

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')

  if (!signatures.includes(expected)) throw new Error('Signature mismatch')
}

export async function POST(request: Request) {
  const rawBody = await request.text()
  const sig = request.headers.get('stripe-signature') || ''
  const webhookSecret = stripeEnv.connectWebhookSecret

  if (!webhookSecret) {
    return new Response('Missing connect webhook secret', { status: 500 })
  }

  let stripeEvent: { type: string; data: { object: Record<string, unknown> }; account?: string }
  try {
    verifySignature(rawBody, sig, webhookSecret)
    stripeEvent = JSON.parse(rawBody)
  } catch (err: unknown) {
    return new Response(`Webhook Error: ${err instanceof Error ? err.message : 'Unknown'}`, { status: 400 })
  }

  const supabase = createAdminClient()
  const { type, data, account: connectedAccountId } = stripeEvent

  // ── checkout.session.completed (rental payment on connected account) ──
  if (type === 'checkout.session.completed') {
    const session = data.object as Record<string, unknown>
    const metadata = session.metadata as Record<string, string> | undefined

    // Only process rental checkouts (they have car_id in metadata)
    if (!metadata?.car_id || !metadata?.tenant_id) {
      return new Response('ok', { status: 200 })
    }

    const tenantId = metadata.tenant_id
    const carId = parseInt(metadata.car_id, 10)
    const startDate = metadata.start_date
    const endDate = metadata.end_date
    const days = parseInt(metadata.days || '0', 10)
    const customerName = metadata.customer_name || 'Customer'
    const customerEmail = (session.customer_email as string) || ''
    const customerPhone = metadata.customer_phone || null
    const pickupTime = metadata.pickup_time || null
    const returnTime = metadata.return_time || null
    const pickupLocation = metadata.pickup_location || null
    const paymentIntentId = (session.payment_intent as string) || null
    const sessionId = (session.id as string) || null
    const amountTotal = (session.amount_total as number) || 0
    const totalDollars = amountTotal / 100
    // Taxes collected for the operator are kept apart from rental revenue
    const taxCents = Math.max(0, Math.min(amountTotal, parseInt(metadata.tax_cents || '0', 10) || 0))
    const taxLines = parseTaxLines(metadata.tax_lines)
    const bookingCode = generateBookingCode()

    // Check for duplicate — idempotency via payment_intent
    if (paymentIntentId) {
      const { data: existing } = await supabase
        .from('reservations')
        .select('id')
        .eq('stripe_payment_id', paymentIntentId)
        .maybeSingle()

      if (existing) {
        return new Response('ok', { status: 200 })
      }
    }

    // Fetch car details for emails
    const { data: car } = await supabase
      .from('cars')
      .select('make, model, model_full')
      .eq('id', carId)
      .eq('tenant_id', tenantId)
      .single()

    const carName = car ? `${carDisplayName(car)}` : `Car #${carId}`

    // Parse extras from checkout metadata
    let extras: unknown = null
    if (metadata.extras) {
      try { extras = JSON.parse(metadata.extras) } catch { /* ignore malformed */ }
    }

    // Create the reservation
    const { data: reservation, error: insertError } = await supabase
      .from('reservations')
      .insert({
        tenant_id: tenantId,
        car_id: carId,
        customer_name: customerName,
        customer_email: customerEmail || null,
        customer_phone: customerPhone,
        pickup_date: startDate,
        return_date: endDate,
        pickup_time: pickupTime,
        return_time: returnTime,
        pickup_location: pickupLocation,
        total_amount: (amountTotal - taxCents) / 100,
        tax_amount: taxCents > 0 ? taxCents / 100 : null,
        tax_lines: taxLines.length > 0 ? taxLines : null,
        status: 'confirmed',
        source: 'stripe',
        stripe_payment_id: paymentIntentId,
        stripe_session_id: sessionId,
        stripe_livemode: !isStripeTestMode(),
        booking_code: bookingCode,
        notes: `Paid online — ${days} day${days !== 1 ? 's' : ''} via Stripe Checkout`,
        extras,
        payment_method: metadata.payment_method || 'card',
        ...(metadata.bonzah === '1' ? { bonzah_requested: true } : {}),
        lang: emailLang(metadata.lang),
      })
      .select('id, booking_code')
      .single()

    if (insertError) {
      console.error('[connect-webhook] Failed to create reservation:', insertError.message)
      return new Response('Reservation insert failed', { status: 500 })
    }

    // ── Renter protection: deposit hold + ID verification ──
    // Failures here never fail the webhook: the booking is already paid.
    try {
      await applyRenterProtection(supabase, {
        tenantId,
        connectedAccountId: connectedAccountId ?? null,
        reservationId: reservation.id,
        bookingCode: reservation.booking_code ?? null,
        paymentIntentId,
        pickupDate: startDate,
        depositHoldRequested: Boolean(metadata.deposit_hold),
      })
    } catch (e) {
      console.error('[connect-webhook] Renter protection setup failed:', e)
    }

    // In-app notification
    createInAppNotification({
      tenantId,
      event: 'new_booking',
      title: 'New Paid Booking',
      body: `${customerName} booked ${carName} (${startDate} → ${endDate}) — $${totalDollars.toFixed(2)} paid via Stripe`,
      metadata: { reservation_id: reservation.id, car_id: carId, source: 'stripe' },
    }).catch(e => console.error('[connect-webhook] In-app notification failed:', e))

    dispatchWebhookEvent(tenantId, 'payment.received', {
      reservation_id: reservation.id,
      car_id: carId,
      amount: totalDollars,
      currency: 'usd',
      payment_intent: paymentIntentId,
      customer_email: customerEmail,
      customer_name: customerName,
    }).catch((err) => console.error('[connect-webhook] webhook dispatch failed:', err))

    // ── Send emails (fire-and-forget) ──

    // Fetch tenant info for emails
    const { data: tenantRow } = await supabase
      .from('tenants')
      .select(TENANT_BRAND_COLUMNS)
      .eq('id', tenantId)
      .single()

    const brand = rowToBrand(tenantRow as TenantBrandRow | null)
    const tenantName = brand.name

    // 1. Notify operator
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id')
      .eq('tenant_id', tenantId)

    if (profiles?.length) {
      const adminClient = createAdminClient()
      const results = await Promise.allSettled(
        profiles.map((p: { id: string }) => adminClient.auth.admin.getUserById(p.id))
      )
      const operatorEmails: string[] = []
      for (const r of results) {
        if (r.status === 'fulfilled') {
          const email = r.value.data?.user?.email
          if (email) operatorEmails.push(email)
        }
      }

      if (operatorEmails.length > 0) {
        sendEmail({
          to: operatorEmails,
          ...newBookingEmail({
            customerName,
            carName,
            pickupDate: startDate,
            returnDate: endDate,
            totalAmount: totalDollars,
            tenantName,
          }),
        }).catch(e => console.error('[connect-webhook] Operator email failed:', e))
      }
    }

    // 2. Confirm to customer
    if (customerEmail && reservation) {
      sendEmail({
        to: customerEmail,
        fromName: tenantName,
        replyTo: brand.email ?? undefined,
        ...bookingConfirmedCustomerEmail({
          customerName,
          brand,
          carName,
          pickupDate: startDate,
          returnDate: endDate,
          pickupLocation: pickupLocation || 'To be confirmed',
          reservationId: reservation.id,
          bookingCode: reservation.booking_code ?? undefined,
          lang: emailLang(metadata.lang),
        }),
      }).catch(e => console.error('[connect-webhook] Customer email failed:', e))
    }
  }

  // ── charge.refunded — mark reservation as refunded ──
  if (type === 'charge.refunded') {
    const charge = data.object as Record<string, unknown>
    const paymentIntentId = charge.payment_intent as string | null

    if (paymentIntentId) {
      await supabase
        .from('reservations')
        .update({ status: 'cancelled', notes: 'Payment refunded via Stripe' })
        .eq('stripe_payment_id', paymentIntentId)
    }
  }

  // ── identity.verification_session.* — renter ID check progress ──
  if (type.startsWith('identity.verification_session.')) {
    const session = data.object as Record<string, unknown>
    const sessionId = session.id as string | undefined
    if (sessionId) {
      const status = identityStatusFromStripe(session.status as string | undefined)
      await supabase
        .from('reservations')
        .update({
          identity_status: status,
          ...(status === 'verified' ? { identity_verified_at: new Date().toISOString() } : {}),
        })
        .eq('identity_session_id', sessionId)
    }
  }

  // ── payment_intent.canceled — a deposit hold expired or was cancelled ──
  if (type === 'payment_intent.canceled') {
    const intent = data.object as Record<string, unknown>
    const meta = intent.metadata as Record<string, string> | undefined
    if (meta?.kind === 'deposit_hold' && intent.id) {
      // Only rows still marked held: a release from the dashboard already set 'released'.
      await supabase
        .from('reservations')
        .update({ deposit_hold_status: 'expired' })
        .eq('deposit_hold_intent_id', intent.id as string)
        .eq('deposit_hold_status', 'held')
    }
  }

  return new Response('ok', { status: 200 })
}

async function applyRenterProtection(
  supabase: ReturnType<typeof createAdminClient>,
  p: {
    tenantId: string
    connectedAccountId: string | null
    reservationId: string
    bookingCode: string | null
    paymentIntentId: string | null
    pickupDate: string
    depositHoldRequested: boolean
  },
) {
  const { data: tenant } = await supabase
    .from('tenants')
    .select(RENTER_PROTECTION_TENANT_COLUMNS)
    .eq('id', p.tenantId)
    .single()
  const rp = tenant as RenterProtectionTenant | null
  if (!rp || !canUseRenterProtection(rp)) return

  const stripeAccountId = p.connectedAccountId || rp.stripe_account_id
  const stripe = getStripe()

  // Save the card used at checkout so the deposit can be held on pickup day.
  const holdCents = depositHoldCents(rp)
  if (p.depositHoldRequested && holdCents > 0 && stripe && stripeAccountId && p.paymentIntentId) {
    const card = await savedCardFromPaymentIntent(stripe, stripeAccountId, p.paymentIntentId)
    await supabase
      .from('reservations')
      .update({
        stripe_customer_id: card.customerId,
        stripe_payment_method_id: card.paymentMethodId,
        deposit_hold_status: 'scheduled',
        deposit_hold_amount: holdCents / 100,
      })
      .eq('id', p.reservationId)

    // Pickup today (or a same-day booking): hold right away. Later pickups are
    // held by the daily deposit-holds job on the pickup date.
    if (p.pickupDate && p.pickupDate <= todayEastern()) {
      await placeDepositHold(supabase, stripe, stripeAccountId, {
        id: p.reservationId,
        tenant_id: p.tenantId,
        booking_code: p.bookingCode,
        stripe_customer_id: card.customerId,
        stripe_payment_method_id: card.paymentMethodId,
      }, holdCents)
    }
  }

  if (rp.require_id_verification) {
    const result = await requestIdentityVerification(supabase, p.tenantId, p.reservationId)
    if (result.error) console.error('[connect-webhook] ID verification request:', result.error)
  }
}
