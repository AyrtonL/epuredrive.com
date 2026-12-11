/**
 * GET /api/identity/return?token=...
 * Where Stripe Identity sends the renter back. Syncs the session status
 * (the Connect webhook also does this) and returns them to the operator's site.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe } from '@/lib/stripe'
import { rateLimit } from '@/lib/rate-limit'
import { appUrl, identityStatusFromStripe, retrieveIdentitySession } from '@/lib/stripe/renter-protection'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, 'identity-return', { windowMs: 60_000, max: 20 })
  if (limited) return limited

  const token = request.nextUrl.searchParams.get('token') || ''
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.redirect(`${appUrl()}/`, 303)

  const supabase = createAdminClient()
  const { data: reservation } = await supabase
    .from('reservations')
    .select('id, tenant_id, identity_session_id, identity_status')
    .eq('identity_token', token)
    .maybeSingle()
  if (!reservation?.tenant_id) return NextResponse.redirect(`${appUrl()}/`, 303)

  const { data: tenant } = await supabase
    .from('tenants')
    .select('slug, stripe_account_id')
    .eq('id', reservation.tenant_id)
    .single()

  let state = reservation.identity_status || 'pending'
  const stripe = getStripe()
  if (stripe && tenant?.stripe_account_id && reservation.identity_session_id) {
    try {
      const session = await retrieveIdentitySession(stripe, tenant.stripe_account_id, reservation.identity_session_id)
      state = identityStatusFromStripe(session.status)
      await supabase
        .from('reservations')
        .update({
          identity_status: state,
          ...(state === 'verified' ? { identity_verified_at: new Date().toISOString() } : {}),
        })
        .eq('id', reservation.id)
    } catch (err: unknown) {
      console.error('[identity/return]', err instanceof Error ? err.message : err)
    }
  }

  const path = tenant?.slug ? `/sites/${encodeURIComponent(tenant.slug)}` : '/'
  return NextResponse.redirect(`${appUrl()}${path}?identity=${state === 'verified' ? 'verified' : 'submitted'}`, 303)
}
