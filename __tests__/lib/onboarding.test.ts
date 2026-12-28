import {
  ONBOARDING_STEPS,
  funnel,
  isSetupReason,
  progressByTenant,
  setupFeedbackLink,
  setupFeedbackToken,
  verifySetupFeedbackToken,
} from '@/lib/tenant/onboarding'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const C = '33333333-3333-4333-8333-333333333333'

describe('progressByTenant', () => {
  it('counts steps and finds the first missing one in order', () => {
    const p = progressByTenant([
      { tenant_id: A, step: 'company_details', reached_at: '2026-12-27T15:00:00Z' },
      { tenant_id: A, step: 'payments', reached_at: null },
      { tenant_id: B, step: 'company_details', reached_at: null },
      { tenant_id: B, step: 'branding', reached_at: null },
      { tenant_id: B, step: 'first_car', reached_at: null },
    ])
    expect(p[A].doneCount).toBe(2)
    expect(p[A].nextStep).toBe('branding')
    expect(p[A].reached.payments).toBeNull()
    expect(p[B].nextStep).toBe('site_live')
    expect(p[C]).toBeUndefined()
  })

  it('reports no next step when every step is done and ignores unknown steps', () => {
    const rows = ONBOARDING_STEPS.map((s) => ({ tenant_id: A, step: s.key, reached_at: null }))
    const p = progressByTenant([...rows, { tenant_id: A, step: 'something_new', reached_at: null }])
    expect(p[A].doneCount).toBe(ONBOARDING_STEPS.length)
    expect(p[A].nextStep).toBeNull()
  })
})

describe('funnel', () => {
  it('counts only the given tenants', () => {
    const p = progressByTenant([
      { tenant_id: A, step: 'company_details', reached_at: null },
      { tenant_id: B, step: 'company_details', reached_at: null },
      { tenant_id: B, step: 'first_car', reached_at: null },
      { tenant_id: C, step: 'first_car', reached_at: null },
    ])
    const rows = funnel([A, B], p)
    expect(rows.find((r) => r.key === 'company_details')?.count).toBe(2)
    expect(rows.find((r) => r.key === 'first_car')?.count).toBe(1)
    expect(rows.find((r) => r.key === 'payments')?.count).toBe(0)
  })
})

describe('setup feedback link', () => {
  const OLD = process.env.ONBOARDING_FEEDBACK_SECRET
  beforeAll(() => { process.env.ONBOARDING_FEEDBACK_SECRET = 'test-secret' })
  afterAll(() => { process.env.ONBOARDING_FEEDBACK_SECRET = OLD })

  it('verifies its own token and returns the tenant', () => {
    expect(verifySetupFeedbackToken(setupFeedbackToken(A))).toBe(A)
  })

  it('rejects a token moved to another tenant or tampered with', () => {
    const sig = setupFeedbackToken(A).split('.')[1]
    expect(verifySetupFeedbackToken(`${B}.${sig}`)).toBeNull()
    expect(verifySetupFeedbackToken(`${A}.${'0'.repeat(64)}`)).toBeNull()
    expect(verifySetupFeedbackToken('garbage')).toBeNull()
    expect(verifySetupFeedbackToken(undefined)).toBeNull()
  })

  it('rejects tokens signed with another secret', () => {
    const token = setupFeedbackToken(A)
    process.env.ONBOARDING_FEEDBACK_SECRET = 'other'
    expect(verifySetupFeedbackToken(token)).toBeNull()
    process.env.ONBOARDING_FEEDBACK_SECRET = 'test-secret'
  })

  it('builds a link with the answer and source', () => {
    const link = setupFeedbackLink('https://epuredrive.com', setupFeedbackToken(A), 'how_to', 'reminder')
    const url = new URL(link)
    expect(url.pathname).toBe('/setup-feedback')
    expect(url.searchParams.get('r')).toBe('how_to')
    expect(url.searchParams.get('s')).toBe('reminder')
    expect(verifySetupFeedbackToken(url.searchParams.get('t'))).toBe(A)
  })

  it('only accepts known reasons', () => {
    expect(isSetupReason('price')).toBe(true)
    expect(isSetupReason('drop table')).toBe(false)
  })
})
