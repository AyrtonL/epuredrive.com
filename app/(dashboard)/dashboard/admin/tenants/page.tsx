import { requireSuperuser } from '@/lib/supabase/admin-auth'
import PageHeader from '@/components/dashboard/PageHeader'
import TenantsManager from './TenantsManager'
import type { Tenant } from '@/lib/supabase/types'
import type { TenantActivitySummary } from '@/lib/tenant/activity'

export default async function TenantsPage() {
  const { supabase } = await requireSuperuser()

  const [{ data: tenants }, { data: profileRows }, { data: carCounts }, { data: bookingCounts }, { data: ownerRows }, { data: activityRows }] = await Promise.all([
    supabase.from('tenants').select('*').order('name'),
    supabase.from('profiles').select('tenant_id'),
    supabase.from('cars').select('tenant_id'),
    supabase.from('reservations').select('tenant_id'),
    supabase.rpc('get_tenant_owners'),
    // Missing until the tenant_activity migration is applied; the page then shows no activity.
    supabase.rpc('get_tenant_activity_summary'),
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
      />
    </div>
  )
}
