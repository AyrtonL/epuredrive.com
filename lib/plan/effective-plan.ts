/**
 * Free-launch mode: when enabled via env, every tenant is treated as if on the
 * Max plan for gating purposes (telematics, integrations, team invites, custom
 * agreements, priority support). The actual `tenants.plan` column is left
 * untouched so the Stripe webhook keeps working and the change is reversible
 * with a single env flip.
 *
 * NEXT_PUBLIC_ prefix so the same constant is readable in client components
 * (e.g. UpgradeButton hides itself client-side).
 */
const FREE_LAUNCH_MODE = process.env.NEXT_PUBLIC_FREE_LAUNCH_MODE === 'true'

/** Plan-tied feature flags that get auto-enabled during free launch. */
export const PLAN_GATED_FLAGS = [
  'bouncie_telematics',
  'turo_sync',
  'quickbooks_sync',
  'custom_domains',
  'api_access',
  'webhooks',
] as const

/**
 * éPure Drive charges no platform fee on online payments, on any plan.
 * Renters pay the operator directly; only the payment processor's own fee
 * (Stripe or Square) applies.
 */
export const PLATFORM_FEE_RATE = 0

export function isFreeLaunchMode(): boolean {
  return FREE_LAUNCH_MODE
}

/**
 * Returns the plan that gating logic should use. During free launch every
 * tenant is treated as 'max'; otherwise the actual plan is returned.
 */
export function getEffectivePlan(actualPlan: string | null | undefined): string {
  if (FREE_LAUNCH_MODE) return 'max'
  return actualPlan ?? 'free'
}

/**
 * Returns the platform fee rate (0..1) to apply on a Stripe Connect payment.
 * Always 0: there is no platform fee on any plan.
 */
export function getPlatformFeeRate(_actualPlan?: string | null): number {
  return PLATFORM_FEE_RATE
}

export function isPlanGatedFlag(flagKey: string): boolean {
  return (PLAN_GATED_FLAGS as readonly string[]).includes(flagKey)
}

/** Plan hierarchy, lowest to highest. Unknown plan strings sort as free (index 0). */
const PLAN_ORDER = ['free', 'starter', 'pro', 'max', 'enterprise'] as const

/**
 * Returns true if `actualPlan` is at or above `minPlan` in the plan hierarchy.
 * Used for features where the `feature_flags` global on/off switch isn't
 * enough on its own (e.g. custom_domains, which has no per-plan gating in
 * `isFeatureEnabled` — it's a single global flag shared by every tenant).
 * During free launch every tenant is treated as 'max' via getEffectivePlan,
 * so callers should pass `getEffectivePlan(actualPlan)` if the feature should
 * also be unlocked during free launch.
 */
export function isPlanAtLeast(actualPlan: string | null | undefined, minPlan: string): boolean {
  const planIdx = PLAN_ORDER.indexOf((actualPlan ?? 'free') as (typeof PLAN_ORDER)[number])
  const minIdx = PLAN_ORDER.indexOf(minPlan as (typeof PLAN_ORDER)[number])
  if (planIdx === -1 || minIdx === -1) return false
  return planIdx >= minIdx
}
