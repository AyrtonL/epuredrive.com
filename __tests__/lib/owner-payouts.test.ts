import {
  validateOwnerPayout,
  paidByOwner,
  payoutsForOwner,
  ownerBalance,
  formatPeriodMonth,
} from '@/lib/consignments/owner-payouts'
import type { OwnerPayout } from '@/lib/supabase/types'

const payout = (p: Partial<OwnerPayout>): OwnerPayout => ({
  id: 'p', tenant_id: 't', owner_id: 'o1', amount: 100, paid_on: '2026-11-01',
  period_month: null, method: null, note: null, ...p,
})

describe('validateOwnerPayout', () => {
  const ok = { owner_id: 'o1', amount: '450.555', paid_on: '2026-12-01', period_month: '2026-11', method: ' Zelle ', note: '  ' }

  it('accepts a payout and tidies it', () => {
    const r = validateOwnerPayout(ok)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.amount).toBe(450.56)
      expect(r.value.method).toBe('Zelle')
      expect(r.value.note).toBeNull()
      expect(r.value.period_month).toBe('2026-11')
    }
  })
  it('refuses a zero, negative or missing amount', () => {
    expect(validateOwnerPayout({ ...ok, amount: 0 }).ok).toBe(false)
    expect(validateOwnerPayout({ ...ok, amount: -5 }).ok).toBe(false)
    expect(validateOwnerPayout({ ...ok, amount: 'abc' }).ok).toBe(false)
  })
  it('refuses a bad date or month', () => {
    expect(validateOwnerPayout({ ...ok, paid_on: '12/01/2026' }).ok).toBe(false)
    expect(validateOwnerPayout({ ...ok, period_month: '2026-13' }).ok).toBe(false)
  })
  it('allows no month', () => {
    const r = validateOwnerPayout({ ...ok, period_month: '' })
    expect(r.ok && r.value.period_month).toBeNull()
  })
  it('needs an owner', () => {
    expect(validateOwnerPayout({ ...ok, owner_id: '' }).ok).toBe(false)
  })
})

describe('paidByOwner and ownerBalance', () => {
  const list = [
    payout({ id: 'a', owner_id: 'o1', amount: '100.10' }),
    payout({ id: 'b', owner_id: 'o1', amount: 200.2 }),
    payout({ id: 'c', owner_id: 'o2', amount: 50 }),
  ]
  it('sums numeric strings per owner', () => {
    const m = paidByOwner(list)
    expect(m.get('o1')).toBe(300.3)
    expect(m.get('o2')).toBe(50)
  })
  it('is what is left of the all-time share', () => {
    expect(ownerBalance(1000, 300.3)).toBe(699.7)
    expect(ownerBalance(200, 300)).toBe(-100)
  })
})

describe('payoutsForOwner', () => {
  it('keeps one owner, newest first', () => {
    const list = [
      payout({ id: 'old', paid_on: '2026-09-01' }),
      payout({ id: 'other', owner_id: 'o2', paid_on: '2026-12-01' }),
      payout({ id: 'new', paid_on: '2026-11-01' }),
    ]
    expect(payoutsForOwner(list, 'o1').map(p => p.id)).toEqual(['new', 'old'])
  })
})

describe('formatPeriodMonth', () => {
  it('names the month', () => {
    expect(formatPeriodMonth('2026-11')).toBe('Nov 2026')
    expect(formatPeriodMonth(null)).toBe('')
    expect(formatPeriodMonth('bad')).toBe('')
  })
})
