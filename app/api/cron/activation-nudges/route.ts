/**
 * POST /api/cron/activation-nudges
 * Emails accounts that signed up but never added a car:
 *   1. a nudge 2–14 days after signup,
 *   2. one reminder 7+ days later if there is still no car (accounts under 30 days only).
 * Accounts older than the window are never emailed. Call daily via cron.
 * Requires: Authorization: Bearer <CRON_SECRET>
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail } from '@/lib/email/resend'
import { firstCarNudgeEmail, firstCarReminderEmail } from '@/lib/email/templates/platform'
import { needsNudge, needsReminder, REMINDER_UNTIL_DAYS, type ActivationTenant } from '@/lib/tenant/activation'
import { SETUP_REASONS, setupFeedbackLink, setupFeedbackToken, type FeedbackSource } from '@/lib/tenant/onboarding'

const APP_URL = 'https://epuredrive.com'

/** "What's holding you back?" answer links; none if links can't be signed (the email still goes). */
function questionLinks(tenantId: string, source: FeedbackSource) {
  try {
    const token = setupFeedbackToken(tenantId)
    return SETUP_REASONS.map((r) => ({ label: r.label, href: setupFeedbackLink(APP_URL, token, r.key, source) }))
  } catch {
    return undefined
  }
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createAdminClient()
  const now = new Date()
  const since = new Date(now.getTime() - (REMINDER_UNTIL_DAYS + 1) * 86_400_000).toISOString()

  const { data: tenants, error } = await supabase
    .from('tenants')
    .select('id, created_at, status, plan, activation_email_sent_at, activation_reminder_sent_at')
    .gte('created_at', since)
    .is('activation_reminder_sent_at', null)
    .limit(500)
  if (error) {
    console.error('[cron/activation-nudges] tenant select failed:', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  const rows = (tenants ?? []) as ActivationTenant[]
  if (rows.length === 0) return NextResponse.json({ nudged: 0, reminded: 0 })

  // Car counts for these tenants only (retired cars count: the account did add one;
  // the sample car added at signup does not).
  const { data: carRows, error: carsError } = await supabase
    .from('cars')
    .select('tenant_id')
    .eq('is_sample', false)
    .in('tenant_id', rows.map((t) => t.id))
  if (carsError) {
    console.error('[cron/activation-nudges] car select failed:', carsError.message)
    return NextResponse.json({ error: carsError.message }, { status: 500 })
  }
  const carCount = new Map<string, number>()
  for (const c of carRows ?? []) carCount.set(c.tenant_id, (carCount.get(c.tenant_id) ?? 0) + 1)

  // tenants.owner_email is not filled at signup; the operator lives in profiles + auth.users.
  const { data: ownerRows, error: ownersError } = await supabase.rpc('get_tenant_owners')
  if (ownersError) {
    console.error('[cron/activation-nudges] get_tenant_owners failed:', ownersError.message)
    return NextResponse.json({ error: ownersError.message }, { status: 500 })
  }
  const owners = new Map<string, { name: string | null; email: string | null }>(
    (ownerRows ?? []).map((o: { tenant_id: string; owner_name: string | null; owner_email: string | null }) => [
      o.tenant_id,
      { name: o.owner_name, email: o.owner_email },
    ]),
  )

  let nudged = 0
  let reminded = 0
  for (const t of rows) {
    const cars = carCount.get(t.id) ?? 0
    const kind = needsNudge(t, cars, now) ? 'nudge' : needsReminder(t, cars, now) ? 'reminder' : null
    if (!kind) continue
    const owner = owners.get(t.id)
    if (!owner?.email) continue

    const firstName = (owner.name ?? '').trim().split(/\s+/)[0] || 'there'
    const links = questionLinks(t.id, kind)
    const email = kind === 'nudge'
      ? firstCarNudgeEmail({ operatorName: firstName, questionLinks: links })
      : firstCarReminderEmail({ operatorName: firstName, questionLinks: links })
    const res = await sendEmail({ to: owner.email, replyTo: 'info@epuredrive.com', ...email })
      .catch((err) => ({ error: err instanceof Error ? err.message : 'send failed', id: null }))
    if (res && !res.error) {
      const column = kind === 'nudge' ? 'activation_email_sent_at' : 'activation_reminder_sent_at'
      await supabase.from('tenants').update({ [column]: now.toISOString() }).eq('id', t.id)
      if (kind === 'nudge') nudged += 1
      else reminded += 1
    } else {
      console.error('[cron/activation-nudges] send failed for tenant', t.id, res?.error)
    }
  }

  return NextResponse.json({ nudged, reminded })
}
