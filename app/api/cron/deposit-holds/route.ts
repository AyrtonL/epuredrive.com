/**
 * POST /api/cron/deposit-holds
 * Daily: places the security deposit hold on the renter's saved card for
 * online bookings whose pickup is today, and renews holds that expired while
 * the rental is still out (card holds last about 7 days).
 * Requires: Authorization: Bearer <CRON_SECRET>. Scheduled by pg_cron.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe, isStripeTestMode } from '@/lib/stripe'
import {
  RENTER_PROTECTION_TENANT_COLUMNS,
  canUseRenterProtection,
  placeDepositHold,
  todayEastern,
  type RenterProtectionTenant,
} from '@/lib/stripe/renter-protection'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const stripe = getStripe()
  if (!stripe) return NextResponse.json({ error: 'Stripe not configured' }, { status: 500 })

  const supabase = createAdminClient()
  const today = todayEastern()

  // Live and test bookings share one database; each site only touches its own.
  const modeFilter = isStripeTestMode()
    ? 'stripe_livemode.eq.false'
    : 'stripe_livemode.is.null,stripe_livemode.eq.true'

  const { data: due, error } = await supabase
    .from('reservations')
    .select('id, tenant_id, booking_code, status, deposit_hold_status, deposit_hold_amount, stripe_customer_id, stripe_payment_method_id, pickup_date, return_date')
    .or(modeFilter)
    .in('deposit_hold_status', ['scheduled', 'expired'])
    .in('status', ['confirmed', 'active'])
    .lte('pickup_date', today)
    .gte('return_date', today)
    .limit(200)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const tenantCache = new Map<string, RenterProtectionTenant | null>()
  let held = 0
  let failed = 0
  let skipped = 0

  for (const r of due ?? []) {
    if (!r.tenant_id) { skipped++; continue }
    if (!tenantCache.has(r.tenant_id)) {
      const { data } = await supabase
        .from('tenants')
        .select(RENTER_PROTECTION_TENANT_COLUMNS)
        .eq('id', r.tenant_id)
        .single()
      tenantCache.set(r.tenant_id, (data as RenterProtectionTenant | null) ?? null)
    }
    const tenant = tenantCache.get(r.tenant_id)
    const amountCents = Math.round(Number(r.deposit_hold_amount ?? 0) * 100)
    if (!tenant?.stripe_account_id || !canUseRenterProtection(tenant) || amountCents <= 0) {
      skipped++
      continue
    }
    const result = await placeDepositHold(supabase, stripe, tenant.stripe_account_id, r, amountCents)
    if (result.ok) held++
    else failed++
  }

  return NextResponse.json({ ok: true, today, held, failed, skipped })
}
