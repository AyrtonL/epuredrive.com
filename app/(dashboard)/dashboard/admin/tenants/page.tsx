import { requireSuperuser } from '@/lib/supabase/admin-auth'
import PageHeader from '@/components/dashboard/PageHeader'
import TenantsManager from './TenantsManager'
import type { Tenant } from '@/lib/supabase/types'
import type { TenantActivitySummary } from '@/lib/tenant/activity'
import { FUNNEL_DAYS, progressByTenant, type StepRow } from '@/lib/tenant/onboarding'
import type { SetupAnswer } from './TenantsManager'

export default async function TenantsPage() {
  const { supabase } = await requireSuperuser()

  const [
    { data: tenants },
    { data: profileRows },
    { data: carCounts },
    { data: bookingCounts },
    { data: ownerRows },
    { data: activityRows },
    { data: stepRows },
    { data: feedbackRows },
  ] = await Promise.all([
    supabase.from('tenants').select('*').order('name'),
    supabase.from('profiles').select('tenant_id'),
    supabase.from('cars').select('tenant_id'),
    supabase.from('reservations').select('tenant_id'),
    supabase.rpc('get_tenant_owners'),
    // Missing until the tenant_activity migration is applied; the page then shows no activity.
    supabase.rpc('get_tenant_activity_summary'),
    // Both empty until the onboarding_funnel migration is applied; the page then shows no setup data.
    supabase.from('tenant_onboarding_steps').select('tenant_id, step, reached_at').limit(5000),
    supabase
      .from('onboarding_feedback')
      .select('tenant_id, reason, comment, created_at')
      .order('created_at', { ascending: false })
      .limit(1000),
  ])

  const rows = (tenants as Tenant[]) ?? []

  const memberCountMap: Record<string, number> = {}
  for (const p of profileRows ?? []) {
    if (p.tenant_id) memberCountMap[p.tenant_id] = (memberCountMap[p.tenant_id] ?? 0) + 1
  }

  const carCountMap: Record<string, number> = {}
  for (const c of carCounts ?? []) {
    if (c.tenant_id) carCountMap[c.tenant_id] = (carCountMap[c.tenant_id] ?? 0) + 1
  }

  const bookingCountMap: Record<string, number> = {}
  for (const b of bookingCounts ?? []) {
    if (b.tenant_id) bookingCountMap[b.tenant_id] = (bookingCountMap[b.tenant_id] ?? 0) + 1
  }

  const ownerMap: Record<string, { name: string; email: string }> = {}
  for (const o of (ownerRows as { tenant_id: string; owner_name: string; owner_email: string }[]) ?? []) {
    ownerMap[o.tenant_id] = { name: o.owner_name, email: o.owner_email }
  }

  const activityMap: Record<string, TenantActivitySummary> = {}
  for (const a of (activityRows as ({ tenant_id: string } & TenantActivitySummary)[]) ?? []) {
    activityMap[a.tenant_id] = { active_days_7: a.active_days_7, active_days_30: a.active_days_30, sessions_30: a.sessions_30 }
  }

  const progress = progressByTenant((stepRows as StepRow[]) ?? [])

  // Recent signups for the setup funnel (inactive accounts left out).
  // Server component: runs once per request, so reading the clock is fine.
  // eslint-disable-next-line react-hooks/purity
  const funnelSince = Date.now() - FUNNEL_DAYS * 86_400_000
  const funnelTenantIds = rows
    .filter((t) => t.status !== 'suspended' && t.plan !== 'deactivated')
    .filter((t) => t.created_at && new Date(t.created_at).getTime() >= funnelSince)
    .map((t) => t.id)

  // Newest answer per tenant (rows come newest first).
  const answerMap: Record<string, SetupAnswer> = {}
  for (const f of (feedbackRows as ({ tenant_id: string } & SetupAnswer)[]) ?? []) {
    if (!answerMap[f.tenant_id]) answerMap[f.tenant_id] = { reason: f.reason, comment: f.comment, created_at: f.created_at }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in pb-32">
      <PageHeader title="Tenants" description={`${rows.length} organizations on the platform.`} />
      <TenantsManager
        tenants={rows}
        memberCounts={memberCountMap}
        carCounts={carCountMap}
        bookingCounts={bookingCountMap}
        owners={ownerMap}
        activity={activityMap}
        progress={progress}
        setupAnswers={answerMap}
        funnelTenantIds={funnelTenantIds}
      />
    </div>
  )
}
