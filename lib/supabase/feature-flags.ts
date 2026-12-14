import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from './server'
import { hasFullAccess, isPlanGatedFlag } from '@/lib/plan/effective-plan'

/**
 * True when the tenant gets every paid feature for free right now (free
 * launch, complimentary pre-launch account, or an active free trial).
 */
async function tenantHasFullAccess(supabase: Awaited<ReturnType<typeof createClient>>, tenantId: string): Promise<boolean> {
  if (hasFullAccess(null)) return true // free-launch mode, no lookup needed
  const { data: tenant } = await supabase
    .from('tenants')
    .select('plan, complimentary_access, trial_started_at')
    .eq('id', tenantId)
    .maybeSingle()
  return hasFullAccess(tenant)
}

/**
 * Check if a feature flag is enabled for a specific tenant.
 * Resolution order:
 *   0. Full access (free launch, complimentary account or free trial):
 *      plan-gated flags are forced on
 *   1. Per-tenant override in `tenant_feature_flags` → use that value
 *   2. No override → use global value from `feature_flags`
 *   3. Flag not found → return false
 */
export async function isFeatureEnabled(
  tenantId: string,
  flagKey: string
): Promise<boolean> {
  const supabase = await createClient()

  if (isPlanGatedFlag(flagKey) && (await tenantHasFullAccess(supabase, tenantId))) return true

  // Check for per-tenant override first
  const { data: override } = await supabase
    .from('tenant_feature_flags')
    .select('enabled')
    .eq('flag_key', flagKey)
    .eq('tenant_id', tenantId)
    .maybeSingle()

  if (override) return override.enabled

  // Fall back to global flag value
  const { data: flag } = await supabase
    .from('feature_flags')
    .select('enabled')
    .eq('key', flagKey)
    .maybeSingle()

  return flag?.enabled ?? false
}

/**
 * Batch-check multiple feature flags for a tenant in 2 queries (not N).
 * Returns a Record<string, boolean> keyed by flag key.
 */
export async function getFeatureFlags(
  tenantId: string,
  flagKeys: string[]
): Promise<Record<string, boolean>> {
  const supabase = await createClient()

  const [{ data: globals }, { data: tenantOverrides }] = await Promise.all([
    supabase
      .from('feature_flags')
      .select('key, enabled')
      .in('key', flagKeys),
    supabase
      .from('tenant_feature_flags')
      .select('flag_key, enabled')
      .eq('tenant_id', tenantId)
      .in('flag_key', flagKeys),
  ])

  const globalMap: Record<string, boolean> = {}
  for (const g of globals ?? []) globalMap[g.key] = g.enabled

  const overrideMap: Record<string, boolean> = {}
  for (const o of tenantOverrides ?? []) overrideMap[o.flag_key] = o.enabled

  const fullAccess = flagKeys.some(isPlanGatedFlag)
    ? await tenantHasFullAccess(supabase, tenantId)
    : false
  const result: Record<string, boolean> = {}
  for (const key of flagKeys) {
    // Full access (free launch, complimentary account, free trial) forces
    // plan-gated flags on, ignoring DB state
    if (fullAccess && isPlanGatedFlag(key)) {
      result[key] = true
      continue
    }
    // Override takes precedence over global
    result[key] = overrideMap[key] ?? globalMap[key] ?? false
  }

  return result
}

/**
 * Upsert a per-tenant feature flag override. Pass an already-authenticated
 * SupabaseClient (admin or server) so this helper stays decoupled from the
 * auth context — the Stripe webhook calls it with the service-role client.
 *
 * Uses `onConflict: 'flag_key,tenant_id'` to match the composite unique
 * index on `tenant_feature_flags`.
 */
export async function setTenantFlag(
  supabase: SupabaseClient,
  tenantId: string,
  flagKey: string,
  enabled: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('tenant_feature_flags')
    .upsert(
      { tenant_id: tenantId, flag_key: flagKey, enabled },
      { onConflict: 'flag_key,tenant_id' },
    )
  if (error) {
    // Don't throw — the caller (e.g. the Stripe webhook) must still return
    // 200 to Stripe even if flag persistence hiccups; log a sanitized note.
    console.warn(
      '[feature-flags] setTenantFlag failed',
      error.message,
    )
  }
}
