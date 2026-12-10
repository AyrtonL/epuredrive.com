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

/** Length of the free trial every new account gets, counted from signup. */
export const TRIAL_DAYS = 30

/**
 * The tenant columns that decide what a tenant can use. Select these and pass
 * the row to `getEffectivePlan` / `hasFullAccess`.
 *
 * - `complimentary_access`: accounts that existed before paid plans launched
 *   keep every feature for free (set once by migration, not editable by tenants).
 * - `trial_started_at`: set at signup; new accounts get every feature for
 *   TRIAL_DAYS from that date.
 */
export const PLAN_ACCESS_COLUMNS = 'plan, complimentary_access, trial_started_at'

export interface PlanAccess {
  plan?: string | null
  complimentary_access?: boolean | null
  trial_started_at?: string | null
}

/** When the tenant's free trial ends, or null if there is no trial date. */
export function getTrialEndsAt(tenant: PlanAccess | null | undefined): Date | null {
  if (!tenant?.trial_started_at) return null
  const start = new Date(tenant.trial_started_at)
  if (Number.isNaN(start.getTime())) return null
  return new Date(start.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000)
}

export function isTrialActive(tenant: PlanAccess | null | undefined, now: Date = new Date()): boolean {
  const endsAt = getTrialEndsAt(tenant)
  return endsAt !== null && now < endsAt
}

/** Whole days left in the trial (0 once it has ended). */
export function getTrialDaysLeft(tenant: PlanAccess | null | undefined, now: Date = new Date()): number {
  const endsAt = getTrialEndsAt(tenant)
  if (!endsAt) return 0
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))
}

/**
 * True when the tenant gets every paid feature without paying: during free
 * launch, for complimentary (pre-launch) accounts, and during the free trial.
 */
export function hasFullAccess(tenant: PlanAccess | null | undefined, now: Date = new Date()): boolean {
  if (FREE_LAUNCH_MODE) return true
  if (!tenant) return false
  return tenant.complimentary_access === true || isTrialActive(tenant, now)
}

/**
 * Returns the plan that gating logic should use.
 *
 * Pass the tenant row (with PLAN_ACCESS_COLUMNS) so complimentary access and
 * the free trial are respected: those tenants are treated as 'max' unless
 * they already pay for something higher. Passing only the plan string still
 * works and only accounts for free-launch mode.
 */
export function getEffectivePlan(
  source: string | PlanAccess | null | undefined,
  now: Date = new Date(),
): string {
  if (source === null || source === undefined || typeof source === 'string') {
    if (FREE_LAUNCH_MODE) return 'max'
    return source ?? 'free'
  }
  const actual = source.plan ?? 'free'
  if (hasFullAccess(source, now) && !isPlanAtLeast(actual, 'max')) return 'max'
  return actual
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
