import { splitConsignment, ownerExpensePct, ownerRevenuePct } from '@/lib/consignments/split'

describe('splitConsignment', () => {
  it('defaults the expense split to the revenue split (classic net split)', () => {
    const s = splitConsignment(1000, 100, { owner_percentage: 70 })
    expect(s.ownerShare).toBeCloseTo(630)
    expect(s.epureShare).toBeCloseTo(270)
  })

  it('applies an explicit expense %', () => {
    const s = splitConsignment(1000, 400, { owner_percentage: '62.00', owner_expense_percentage: '50' })
    expect(s.ownerRevenue).toBeCloseTo(620)
    expect(s.ownerExpenses).toBeCloseTo(200)
    expect(s.ownerShare).toBeCloseTo(420)
    expect(s.epureShare).toBeCloseTo(180) // 380 − 200
  })

  it('owner + éPure always add up to revenue − expenses', () => {
    for (const [rev, exp, p, e] of [[1000, 200, 70, 100], [0, 890.92, 40, null], [500, 900, 62, 0]] as const) {
      const s = splitConsignment(rev, exp, { owner_percentage: p, owner_expense_percentage: e })
      expect(s.ownerShare + s.epureShare).toBeCloseTo(rev - exp)
    }
  })

  it('pct helpers: null revenue → 70, null expense → revenue pct, clamps', () => {
    expect(ownerRevenuePct({ owner_percentage: null })).toBe(70)
    expect(ownerExpensePct({ owner_percentage: '62.00', owner_expense_percentage: null })).toBe(62)
    expect(ownerExpensePct({ owner_percentage: 62, owner_expense_percentage: 150 })).toBe(100)
  })
})
