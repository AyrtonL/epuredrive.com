import { coversRental, insuranceState, insuranceToken, verifyInsuranceToken } from '@/lib/insurance/renter-insurance'

const ID = '3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c'

describe('renter insurance link', () => {
  const env = process.env
  beforeEach(() => {
    process.env = { ...env, SUPABASE_SERVICE_ROLE_KEY: 'test-secret' }
  })
  afterAll(() => {
    process.env = env
  })

  it('round-trips a signed token', () => {
    const token = insuranceToken(ID)
    expect(verifyInsuranceToken(token)).toBe(ID)
  })

  it('rejects a tampered or foreign token', () => {
    const token = insuranceToken(ID)
    const other = '00000000-0000-4000-8000-000000000000'
    expect(verifyInsuranceToken(token.replace(ID, other))).toBeNull()
    expect(verifyInsuranceToken(token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a'))).toBeNull()
    expect(verifyInsuranceToken('not-a-token')).toBeNull()
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'another-secret'
    expect(verifyInsuranceToken(token)).toBeNull()
  })
})

describe('coversRental', () => {
  it('needs the policy to last until the return date', () => {
    expect(coversRental('2026-12-20', '2026-12-20')).toBe(true)
    expect(coversRental('2027-03-01', '2026-12-20')).toBe(true)
    expect(coversRental('2026-12-19', '2026-12-20')).toBe(false)
  })
  it('does not flag unknown dates', () => {
    expect(coversRental(null, '2026-12-20')).toBe(true)
    expect(coversRental('2026-12-19', null)).toBe(true)
  })
})

describe('insuranceState', () => {
  const base = { insurance_provider: 'GEICO', insurance_policy_number: 'P-1', insurance_expiration_date: '2027-01-01', return_date: '2026-12-20' }
  it('reads the booking', () => {
    expect(insuranceState(base)).toBe('received')
    expect(insuranceState({ ...base, insurance_policy_number: ' ' })).toBe('missing')
    expect(insuranceState({ ...base, insurance_expiration_date: '2026-12-01' })).toBe('expires_early')
  })
})
