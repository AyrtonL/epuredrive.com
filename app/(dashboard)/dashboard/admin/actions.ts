'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { ensureTenantSubdomain } from '@/lib/netlify/domain-aliases'

// ── Auth guard ─────────────────────────────────────────────────────────────────

async function requireSuperuserAction() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'superuser') throw new Error('Forbidden: superuser only')

  return { supabase, userId: user.id }
}

// ── Audit log helper ───────────────────────────────────────────────────────────

async function log(
  supabase: Awaited<ReturnType<typeof createClient>>,
  level: 'info' | 'warning' | 'error',
  actor: string,
  message: string,
  tenantId?: string | null,
  userId?: string | null,
  metadata?: Record<string, unknown>
) {
  await supabase.from('audit_logs').insert({
    level,
    actor,
    message,
    tenant_id: tenantId ?? null,
    user_id: userId ?? null,
    metadata: metadata ?? null,
  })
}

// ── Tenant Actions ─────────────────────────────────────────────────────────────

export async function createTenant(data: {
  name: string
  slug: string
  plan?: string
}): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const slug = data.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-')
  if (!data.name.trim() || !slug) {
    return { error: 'Name and slug are required.' }
  }

  // Check slug uniqueness
  const { data: existing } = await supabase
    .from('tenants')
    .select('id')
    .eq('slug', slug)
    .maybeSingle()

  if (existing) {
    return { error: `Slug "${slug}" is already taken.` }
  }

  const { error } = await supabase.from('tenants').insert({
    name: data.name.trim(),
    slug,
    plan: data.plan || 'free',
  })

  if (error) return { error: error.message }

  const alias = await ensureTenantSubdomain(slug)
  if (alias.error) {
    await log(supabase, 'warning', 'admin', `Subdomain for ${slug} not registered yet: ${alias.error}`, null, userId)
  }

  await log(supabase, 'info', 'admin', `Tenant created: ${data.name} (${slug})`, null, userId)
  revalidatePath('/dashboard/admin/tenants')
  revalidatePath('/dashboard/admin/stats')
  return { error: null }
}

export async function updateTenantPlan(
  tenantId: string,
  plan: string
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('name, plan')
    .eq('id', tenantId)
    .single()

  const { error } = await supabase
    .from('tenants')
    .update({ plan })
    .eq('id', tenantId)

  if (error) return { error: error.message }

  await log(
    supabase, 'info', 'admin',
    `Plan changed: ${tenant?.plan ?? 'free'} → ${plan} for "${tenant?.name}"`,
    tenantId, userId
  )
  revalidatePath('/dashboard/admin/tenants')
  revalidatePath('/dashboard/admin/plans')
  revalidatePath('/dashboard/admin/stats')
  return { error: null }
}

export async function deleteTenant(
  tenantId: string
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('name')
    .eq('id', tenantId)
    .single()

  // Single transactional cascade (Postgres RPC). Either everything is deleted
  // or nothing is — no more orphaned child rows from a mid-way failure.
  const { error } = await supabase.rpc('delete_tenant_cascade', { p_tenant_id: tenantId })

  if (error) return { error: error.message }

  await log(supabase, 'warning', 'admin', `Tenant deleted: "${tenant?.name}"`, null, userId)
  revalidatePath('/dashboard/admin/tenants')
  revalidatePath('/dashboard/admin/stats')
  return { error: null }
}

/** Suspend or reactivate a tenant without destroying any data. */
export async function setTenantSuspended(
  tenantId: string,
  suspended: boolean,
  reason?: string
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const { data: tenant } = await supabase
    .from('tenants').select('name').eq('id', tenantId).single()

  const { error } = await supabase
    .from('tenants')
    .update({
      status: suspended ? 'suspended' : 'active',
      suspended_at: suspended ? new Date().toISOString() : null,
      suspended_reason: suspended ? (reason ?? null) : null,
    })
    .eq('id', tenantId)

  if (error) return { error: error.message }

  await log(
    supabase, suspended ? 'warning' : 'info', 'admin',
    `Tenant ${suspended ? 'suspended' : 'reactivated'}: "${tenant?.name}"`,
    tenantId, userId
  )
  revalidatePath('/dashboard/admin/tenants')
  revalidatePath('/dashboard/admin/stats')
  return { error: null }
}

// ── User Actions ───────────────────────────────────────────────────────────────

export async function updateUserRole(
  profileId: string,
  role: string
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const validRoles = ['superuser', 'admin', 'manager', 'staff', 'finance', 'owner']
  if (!validRoles.includes(role)) {
    return { error: `Invalid role: ${role}` }
  }

  const { data: target } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', profileId)
    .single()

  // Self-lockout guard: a superuser cannot demote themselves out of superuser
  // (which would remove their own platform access with no way back in-app).
  if (profileId === userId && target?.role === 'superuser' && role !== 'superuser') {
    return { error: 'You cannot remove your own superuser access. Ask another superuser to do it.' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ role })
    .eq('id', profileId)

  if (error) return { error: error.message }

  await log(
    supabase, 'info', 'admin',
    `Role changed: ${target?.role ?? 'none'} → ${role} for "${target?.full_name ?? profileId}"`,
    null, userId
  )
  revalidatePath('/dashboard/admin/users')
  return { error: null }
}

export async function assignUserTenant(
  profileId: string,
  tenantId: string | null
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const { error } = await supabase
    .from('profiles')
    .update({ tenant_id: tenantId })
    .eq('id', profileId)

  if (error) return { error: error.message }

  await log(
    supabase, 'info', 'admin',
    `User ${profileId} ${tenantId ? `assigned to tenant ${tenantId}` : 'unassigned from tenant'}`,
    tenantId, userId
  )
  revalidatePath('/dashboard/admin/users')
  revalidatePath('/dashboard/admin/tenants')
  return { error: null }
}

// ── Support Ticket Actions ─────────────────────────────────────────────────────

export async function updateSupportTicketStatus(
  ticketId: string,
  status: 'open' | 'in_progress' | 'closed'
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const { data: ticket } = await supabase
    .from('support_tickets')
    .select('ticket_number, status')
    .eq('id', ticketId)
    .single()

  const { error } = await supabase
    .from('support_tickets')
    .update({ status })
    .eq('id', ticketId)

  if (error) return { error: error.message }

  await log(
    supabase, 'info', 'admin',
    `Support ticket ${ticket?.ticket_number}: ${ticket?.status ?? 'open'} → ${status}`,
    null, userId
  )
  revalidatePath('/dashboard/admin/support')
  return { error: null }
}

// ── Feature Flag Actions ───────────────────────────────────────────────────────

export async function toggleFeatureFlag(
  key: string,
  enabled: boolean
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const { error } = await supabase
    .from('feature_flags')
    .update({ enabled, updated_at: new Date().toISOString() })
    .eq('key', key)

  if (error) return { error: error.message }

  await log(
    supabase, 'info', 'admin',
    `Feature flag "${key}" ${enabled ? 'enabled' : 'disabled'}`,
    null, userId
  )
  revalidatePath('/dashboard/admin/flags')
  return { error: null }
}

export async function setTenantFlagOverride(
  flagKey: string,
  tenantId: string,
  enabled: boolean
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  // Upsert: insert or update the override
  const { error } = await supabase
    .from('tenant_feature_flags')
    .upsert(
      { flag_key: flagKey, tenant_id: tenantId, enabled },
      { onConflict: 'flag_key,tenant_id' }
    )

  if (error) return { error: error.message }

  await log(
    supabase, 'info', 'admin',
    `Tenant override: "${flagKey}" → ${enabled ? 'ON' : 'OFF'} for tenant ${tenantId}`,
    tenantId, userId
  )
  revalidatePath('/dashboard/admin/flags')
  return { error: null }
}

export async function removeTenantFlagOverride(
  flagKey: string,
  tenantId: string
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireSuperuserAction()

  const { error } = await supabase
    .from('tenant_feature_flags')
    .delete()
    .eq('flag_key', flagKey)
    .eq('tenant_id', tenantId)

  if (error) return { error: error.message }

  await log(
    supabase, 'info', 'admin',
    `Tenant override removed: "${flagKey}" for tenant ${tenantId} (falls back to global)`,
    tenantId, userId
  )
  revalidatePath('/dashboard/admin/flags')
  return { error: null }
}
