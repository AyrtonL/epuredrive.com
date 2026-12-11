/**
 * GET /api/identity/start?token=...
 * The renter's emailed "Verify my identity" link. Opens (or reuses) a Stripe
 * Identity session on the operator's Stripe account and redirects to it.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe } from '@/lib/stripe'
import { rateLimit } from '@/lib/rate-limit'
import {
  appUrl,
  createIdentitySession,
  identityStatusFromStripe,
  retrieveIdentitySession,
} from '@/lib/stripe/renter-protection'

export const dynamic = 'force-dynamic'

function done(slug: string | null, state: string) {
  const path = slug ? `/sites/${encodeURIComponent(slug)}` : '/'
  return NextResponse.redirect(`${appUrl()}${path}?identity=${state}`, 303)
}

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, 'identity-start', { windowMs: 60_000, max: 10 })
  if (limited) return limited

  const token = request.nextUrl.searchParams.get('token') || ''
  if (!/^[a-f0-9]{48}$/.test(token)) {
    return NextResponse.json({ error: 'Invalid link' }, { status: 404 })
  }

  const supabase = createAdminClient()
  const { data: reservation } = await supabase
    .from('reservations')
    .select('id, tenant_id, customer_email, status, identity_session_id, identity_status')
    .eq('identity_token', token)
    .maybeSingle()
  if (!reservation?.tenant_id) {
    return NextResponse.json({ error: 'Invalid link' }, { status: 404 })
  }

  const { data: tenant } = await supabase
    .from('tenants')
    .select('slug, stripe_account_id')
    .eq('id', reservation.tenant_id)
    .single()

  if (reservation.identity_status === 'verified') return done(tenant?.slug ?? null, 'verified')
  if (reservation.status === 'cancelled' || reservation.status === 'rejected') {
    return done(tenant?.slug ?? null, 'closed')
  }

  const stripe = getStripe()
  if (!stripe || !tenant?.stripe_account_id) {
    return done(tenant?.slug ?? null, 'unavailable')
  }

  try {
    // Reuse an open session so a renter who comes back picks up where they left off.
    if (reservation.identity_session_id) {
      const existing = await retrieveIdentitySession(stripe, tenant.stripe_account_id, reservation.identity_session_id)
      const status = identityStatusFromStripe(existing.status)
      if (status === 'verified' || status === 'processing') {
        await supabase.from('reservations').update({ identity_status: status }).eq('id', reservation.id)
        return done(tenant.slug, status)
      }
      if (status === 'requires_input' && existing.url) {
        return NextResponse.redirect(existing.url, 303)
      }
    }

    const session = await createIdentitySession(stripe, tenant.stripe_account_id, {
      reservationId: reservation.id,
      tenantId: reservation.tenant_id,
      token,
      email: reservation.customer_email,
    })
    await supabase
      .from('reservations')
      .update({ identity_session_id: session.id, identity_status: 'pending' })
      .eq('id', reservation.id)

    if (!session.url) return done(tenant.slug, 'unavailable')
    return NextResponse.redirect(session.url, 303)
  } catch (err: unknown) {
    // Most often: Stripe Identity isn't activated on the operator's Stripe account.
    console.error('[identity/start]', err instanceof Error ? err.message : err)
    return done(tenant.slug, 'unavailable')
  }
}
