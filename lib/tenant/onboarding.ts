// lib/tenant/onboarding.ts
//
// Setup funnel for new accounts: the steps the database stamps in
// tenant_onboarding_steps (see supabase/migrations/*_onboarding_funnel.sql),
// and the "What's holding you back?" answers from the activation emails.
// Pure helpers plus a signed link, so it can be tested without a DB.

import crypto from 'crypto'

export const ONBOARDING_STEPS = [
  { key: 'company_details', label: 'Company details', short: 'Details' },
  { key: 'branding', label: 'Logo', short: 'Logo' },
  { key: 'first_car', label: 'First car', short: 'Car' },
  { key: 'site_live', label: 'Car on booking site', short: 'Site' },
  { key: 'payments', label: 'Payments connected', short: 'Pay' },
  { key: 'first_booking', label: 'First booking', short: 'Booking' },
] as const

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]['key']

export interface StepRow {
  tenant_id: string
  step: string
  /** NULL = reached before tracking started. */
  reached_at: string | null
}

export interface TenantProgress {
  /** Step key → when it was reached (null = before tracking). Missing = not reached. */
  reached: Partial<Record<OnboardingStep, string | null>>
  doneCount: number
  /** First step in order that isn't done yet, or null when all are done. */
  nextStep: OnboardingStep | null
}

const STEP_KEYS = new Set<string>(ONBOARDING_STEPS.map((s) => s.key))

export function progressByTenant(rows: StepRow[]): Record<string, TenantProgress> {
  const out: Record<string, TenantProgress> = {}
  for (const r of rows) {
    if (!STEP_KEYS.has(r.step)) continue
    const p = (out[r.tenant_id] ??= { reached: {}, doneCount: 0, nextStep: null })
    if (!(r.step in p.reached)) p.doneCount += 1
    p.reached[r.step as OnboardingStep] = r.reached_at
  }
  for (const p of Object.values(out)) p.nextStep = nextStepOf(p.reached)
  return out
}

export function emptyProgress(): TenantProgress {
  return { reached: {}, doneCount: 0, nextStep: ONBOARDING_STEPS[0].key }
}

function nextStepOf(reached: TenantProgress['reached']): OnboardingStep | null {
  return ONBOARDING_STEPS.find((s) => !(s.key in reached))?.key ?? null
}

/** Accounts newer than this count toward the admin setup funnel. */
export const FUNNEL_DAYS = 90

export interface FunnelRow {
  key: OnboardingStep
  label: string
  count: number
}

/** How many of the given tenants reached each step. */
export function funnel(tenantIds: string[], progress: Record<string, TenantProgress>): FunnelRow[] {
  return ONBOARDING_STEPS.map((s) => ({
    key: s.key,
    label: s.label,
    count: tenantIds.filter((id) => progress[id] && s.key in progress[id].reached).length,
  }))
}

// ── "What's holding you back?" ───────────────────────────────────────────────

export const SETUP_REASONS = [
  { key: 'no_time', label: "I haven't had time yet" },
  { key: 'how_to', label: "I'm not sure how to set it up" },
  { key: 'missing_feature', label: "It's missing something I need" },
  { key: 'price', label: 'The price' },
  { key: 'just_looking', label: 'I was just looking around' },
  { key: 'other', label: 'Something else' },
] as const

export type SetupReason = (typeof SETUP_REASONS)[number]['key']
export type FeedbackSource = 'nudge' | 'reminder'

export function isSetupReason(v: unknown): v is SetupReason {
  return typeof v === 'string' && SETUP_REASONS.some((r) => r.key === v)
}

export function reasonLabel(v: string): string {
  return SETUP_REASONS.find((r) => r.key === v)?.label ?? v
}

export function isFeedbackSource(v: unknown): v is FeedbackSource {
  return v === 'nudge' || v === 'reminder'
}

// ── Signed link ──────────────────────────────────────────────────────────────
// `tenantId.signature`: lets the person who got the email answer for their own
// account without signing in, and for no other account.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function secret(): string | null {
  return process.env.ONBOARDING_FEEDBACK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null
}

function sign(tenantId: string, key: string): string {
  return crypto.createHmac('sha256', key).update(`setup-feedback:${tenantId.toLowerCase()}`).digest('hex')
}

export function setupFeedbackToken(tenantId: string): string {
  const key = secret()
  if (!key) throw new Error('Setup feedback links are not configured')
  return `${tenantId.toLowerCase()}.${sign(tenantId, key)}`
}

export function verifySetupFeedbackToken(token: string | null | undefined): string | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [tenantId, sig] = parts
  if (!UUID.test(tenantId) || !/^[a-f0-9]{64}$/.test(sig)) return null
  const key = secret()
  if (!key) return null
  const expected = Buffer.from(sign(tenantId, key), 'hex')
  const actual = Buffer.from(sig, 'hex')
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null
  return tenantId.toLowerCase()
}

export function setupFeedbackLink(appUrl: string, token: string, reason: SetupReason, source: FeedbackSource): string {
  const q = new URLSearchParams({ t: token, r: reason, s: source })
  return `${appUrl}/setup-feedback?${q.toString()}`
}
