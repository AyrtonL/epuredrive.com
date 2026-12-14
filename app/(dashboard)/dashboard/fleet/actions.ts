'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { sendEmail } from '@/lib/email/resend'
import { planLimitWarningEmail } from '@/lib/email/templates/platform'
import type { Car } from '@/lib/supabase/types'
import { getEffectivePlan } from '@/lib/plan/effective-plan'
import { PLAN_VEHICLE_LIMITS } from '@/lib/plan/vehicle-limits'

async function getTenantId(): Promise<string> {
  const { tenantId } = await requireTenantId()
  return tenantId
}

async function removeUnusedSampleCars(supabase: Awaited<ReturnType<typeof createClient>>, tenantId: string) {
  const { data: samples } = await supabase.from('cars').select('id').eq('tenant_id', tenantId).eq('is_sample', true)
  for (const { id } of samples ?? []) {
    const { count } = await supabase.from('reservations').select('id', { count: 'exact', head: true }).eq('car_id', id)
    if ((count ?? 0) === 0) await supabase.from('cars').delete().eq('id', id).eq('is_sample', true)
  }
}

export async function createCar(
  data: Omit<Car, 'id' | 'tenant_id'>
): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()

  // Enforce vehicle limit based on plan
  const [{ data: tenant }, { count }] = await Promise.all([
    supabase.from('tenants').select('plan, complimentary_access, trial_started_at').eq('id', tenantId).single(),
    supabase.from('cars').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('is_sample', false),
  ])

  // Free launch, complimentary accounts and the free trial count as Max
  const plan = getEffectivePlan(tenant)
  const limit = PLAN_VEHICLE_LIMITS[plan] ?? PLAN_VEHICLE_LIMITS.free
  const currentCount = count ?? 0

  if (currentCount >= limit) {
    return { error: `Your ${plan} plan allows up to ${limit} vehicles. Upgrade your plan to add more.` }
  }

  const { error } = await supabase
    .from('cars')
    .insert({ ...data, tenant_id: tenantId })

  // The first real car replaces the sample car new accounts start with,
  // unless the operator made bookings on it (those stay with their car).
  if (!error && currentCount === 0) {
    await removeUnusedSampleCars(supabase, tenantId)
  }

  if (!error && plan !== 'enterprise' && Number.isFinite(limit)) {
    const newCount = currentCount + 1
    const crossedThreshold = newCount >= Math.ceil(limit * 0.8)
    if (crossedThreshold) {
      notifyPlanLimit({ tenantId, plan, currentCount: newCount, limit }).catch(() => {})
    }
  }

  revalidatePath('/dashboard/fleet')
  return { error: error?.message ?? null }
}

async function notifyPlanLimit(params: {
  tenantId: string
  plan: string
  currentCount: number
  limit: number
}): Promise<void> {
  const admin = createAdminClient()

  const { data: tenant } = await admin
    .from('tenants')
    .select('brand_name, name, plan_limit_warning_last_count')
    .eq('id', params.tenantId)
    .single()

  const lastNotified = (tenant as { plan_limit_warning_last_count?: number } | null)
    ?.plan_limit_warning_last_count ?? 0
  if (params.currentCount <= lastNotified) return

  const operatorName = tenant?.brand_name || tenant?.name || ''

  const { data: profiles } = await admin
    .from('profiles')
    .select('id, role')
    .eq('tenant_id', params.tenantId)
    .in('role', ['owner', 'admin'])

  if (!profiles?.length) return

  const emailResults = await Promise.allSettled(
    profiles.map(p => admin.auth.admin.getUserById(p.id))
  )
  const recipients: string[] = []
  for (const r of emailResults) {
    if (r.status === 'fulfilled' && r.value.data?.user?.email) {
      recipients.push(r.value.data.user.email)
    }
  }
  if (!recipients.length) return

  await Promise.allSettled(
    recipients.map(to =>
      sendEmail({
        to,
        ...planLimitWarningEmail({
          operatorName,
          plan: params.plan,
          currentCount: params.currentCount,
          limit: params.limit,
        }),
      })
    )
  )

  await admin
    .from('tenants')
    .update({ plan_limit_warning_last_count: params.currentCount })
    .eq('id', params.tenantId)
}

export async function updateCar(
  id: number,
  data: Partial<Omit<Car, 'id' | 'tenant_id'>>
): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { error } = await supabase.from('cars').update(data).eq('id', id).eq('tenant_id', tenantId)
  revalidatePath('/dashboard/fleet')
  revalidatePath(`/dashboard/fleet/${id}`)
  return { error: error?.message ?? null }
}

/**
 * Retire a car. This is a SOFT delete — it sets status to 'retired' and keeps
 * all reservations, revenue, and service history intact. Previously this
 * hard-deleted reservations/turo_feeds/blocked_dates, permanently destroying
 * the data needed for lifetime P&L and financial reports.
 */
export async function deleteCar(id: number): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()

  const { data: car } = await supabase
    .from('cars')
    .select('id')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .single()

  if (!car) {
    return { error: 'Car not found or access denied' }
  }

  const { error } = await supabase
    .from('cars')
    .update({ status: 'retired' })
    .eq('id', id)
    .eq('tenant_id', tenantId)

  revalidatePath('/dashboard/fleet')
  revalidatePath(`/dashboard/fleet/${id}`)
  return { error: error?.message ?? null }
}
