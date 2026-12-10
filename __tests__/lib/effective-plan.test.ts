// __tests__/lib/effective-plan.test.ts
// Runs with NEXT_PUBLIC_FREE_LAUNCH_MODE unset, i.e. paid plans live.
import {
  getEffectivePlan,
  getPlatformFeeRate,
  getTrialDaysLeft,
  hasFullAccess,
  isTrialActive,
  TRIAL_DAYS,
} from '@/lib/plan/effective-plan'

const NOW = new Date('2026-12-10T12:00:00Z')
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 24 * 60 * 60 * 1000).toISOString()

describe('free trial and complimentary access', () => {
  it('gives a new account Max for the length of the trial', () => {
    const tenant = { plan: 'free', complimentary_access: false, trial_started_at: daysAgo(10) }
    expect(TRIAL_DAYS).toBe(30)
    expect(isTrialActive(tenant, NOW)).toBe(true)
    expect(getTrialDaysLeft(tenant, NOW)).toBe(20)
    expect(getEffectivePlan(tenant, NOW)).toBe('max')
  })

  it('drops to the stored plan once the trial ends', () => {
    const tenant = { plan: 'free', complimentary_access: false, trial_started_at: daysAgo(31) }
    expect(isTrialActive(tenant, NOW)).toBe(false)
    expect(hasFullAccess(tenant, NOW)).toBe(false)
    expect(getEffectivePlan(tenant, NOW)).toBe('free')
  })

  it('keeps complimentary accounts on Max with no time limit', () => {
    const tenant = { plan: 'free', complimentary_access: true, trial_started_at: daysAgo(200) }
    expect(getEffectivePlan(tenant, NOW)).toBe('max')
  })

  it('never lowers a plan that is already higher than Max', () => {
    const tenant = { plan: 'enterprise', complimentary_access: true, trial_started_at: null }
    expect(getEffectivePlan(tenant, NOW)).toBe('enterprise')
  })

  it('still accepts a bare plan string', () => {
    expect(getEffectivePlan('pro')).toBe('pro')
    expect(getEffectivePlan(null)).toBe('free')
  })
})

describe('platform fee', () => {
  it('is zero on every plan', () => {
    for (const plan of ['free', 'starter', 'pro', 'max', 'enterprise', null]) {
      expect(getPlatformFeeRate(plan)).toBe(0)
    }
  })
})
