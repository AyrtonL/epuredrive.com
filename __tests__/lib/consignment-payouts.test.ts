import { computeCarPayout, groupOwnerPayouts } from '@/lib/consignments/payouts'
import type { Consignment, ConsignmentOwner, Reservation, Transaction } from '@/lib/supabase/types'

function res(p: Partial<Reservation>): Reservation {
  return {
    id: 'r1', booking_code: 'B', car_id: 26, customer_name: 'C',
    pickup_date: '2026-06-10', return_date: '2026-06-12',
    total_amount: 1000, status: 'completed', ...p,
  } as Reservation
}
function con(p: Partial<Consignment> = {}): Consignment {
  return {
    id: 'c1', car_id: 26, owner_id: 'o1',
    owner_name: null, owner_email: null, owner_phone: null,
    owner_percentage: 70, contract_start: null, contract_end: null,
    notes: null, tenant_id: 't1', ...p,
  } as Consignment
}
function owner(p: Partial<ConsignmentOwner>): ConsignmentOwner {
  return {
    id: 'o1', tenant_id: 't1', name: 'Jorge', email: null, phone: null,
    default_percentage: 70, notes: null, ...p,
  } as ConsignmentOwner
}
function tx(p: Partial<Transaction> = {}): Transaction {
  return { id: 'r1', transaction_date: '2026-06-11', type: 'expense',
    category: 'fuel', amount: 100, description: null, car_id: 26, ...p } as Transaction
}

const WIDE_FROM = '0001-01-01'
const WIDE_TO = '9999-12-31'

describe('computeCarPayout', () => {
  it('counts only completed revenue, nets out expenses, splits by pct', () => {
    const c = con({ owner_percentage: 70 })
    const out = computeCarPayout(
      c,
      [res({ total_amount: 1000, status: 'completed' })],
      [tx({ amount: 100 })],
      WIDE_FROM, WIDE_TO
    )
    expect(out.earnedGross).toBe(1000)
    expect(out.expenses).toBe(100)
    expect(out.net).toBe(900)
    expect(out.ownerShare).toBe(630)   // 900 * 0.70
    expect(out.epureShare).toBe(270)   // 900 * 0.30
  })

  it('excludes active/confirmed/cancelled from earned but reports active separately', () => {
    const c = con({ owner_percentage: 50 })
    const out = computeCarPayout(
      c,
      [
        res({ total_amount: 1000, status: 'completed' }),
        res({ id: 'r2', total_amount: 500, status: 'active' }),
        res({ id: 'r3', total_amount: 400, status: 'confirmed' }),
        res({ id: 'r4', total_amount: 999, status: 'cancelled' }),
      ],
      [],
      WIDE_FROM, WIDE_TO
    )
    expect(out.earnedGross).toBe(1000)
    expect(out.activeGross).toBe(500)
    expect(out.ownerShare).toBe(500)          // 1000 * 0.50
    expect(out.activeOwnerShare).toBe(250)    // 500 * 0.50 (informational)
  })

  it('keeps expenses that exceed revenue: owner share goes negative (owner owes)', () => {
    // Real case: a consigned car with no rentals yet but $890.92 of expenses.
    const out = computeCarPayout(
      con({ owner_percentage: 40 }),
      [],
      [tx({ amount: 890.92 })],
      WIDE_FROM, WIDE_TO
    )
    expect(out.net).toBeCloseTo(-890.92)
    expect(out.ownerExpenses).toBeCloseTo(356.368)  // 40% of the expenses
    expect(out.ownerShare).toBeCloseTo(-356.368)    // owner owes their share
    expect(out.epureShare).toBeCloseTo(-534.552)
  })

  it('uses a separate expense % when set (owner 70% of revenue, 100% of expenses)', () => {
    const out = computeCarPayout(
      con({ owner_percentage: 70, owner_expense_percentage: 100 }),
      [res({ total_amount: 1000, status: 'completed' })],
      [tx({ amount: 200 })],
      WIDE_FROM, WIDE_TO
    )
    expect(out.ownerExpensePct).toBe(100)
    expect(out.ownerExpenses).toBe(200)
    expect(out.ownerShare).toBe(500)  // 700 − 200
    expect(out.epureShare).toBe(300)  // 300 − 0
  })

  it('expense % of 0 means the company absorbs every expense', () => {
    const out = computeCarPayout(
      con({ owner_percentage: 60, owner_expense_percentage: '0' as unknown as number }),
      [res({ total_amount: 1000, status: 'completed' })],
      [tx({ amount: 100 })],
      WIDE_FROM, WIDE_TO
    )
    expect(out.ownerShare).toBe(600)
    expect(out.epureShare).toBe(300)  // 400 − 100
  })

  it('a per-expense owner % overrides the general expense % (Marcelo: 50% + title 100%)', () => {
    // Real case, car #59: insurance $70 at the general 50%, title transfer
    // $820.92 with its own owner %.
    const out = computeCarPayout(
      con({ owner_percentage: 40, owner_expense_percentage: 50 }),
      [],
      [
        tx({ id: 'ins', amount: 70, category: 'insurance' }),
        tx({ id: 'title', amount: 820.92, category: 'registration', owner_expense_percentage: '100' as unknown as number }),
      ],
      WIDE_FROM, WIDE_TO
    )
    expect(out.expenses).toBeCloseTo(890.92)
    expect(out.ownerExpenses).toBeCloseTo(35 + 820.92)
    expect(out.ownerShare).toBeCloseTo(-855.92)
    expect(out.epureShare).toBeCloseTo(-35)
    expect(out.ownerShare + out.epureShare).toBeCloseTo(-890.92)
  })

  it('a per-expense override of 0% leaves that expense fully on éPure', () => {
    const out = computeCarPayout(
      con({ owner_percentage: 70, owner_expense_percentage: 50 }),
      [res({ total_amount: 1000, status: 'completed' })],
      [tx({ amount: 100 }), tx({ id: 'b', amount: 200, owner_expense_percentage: 0 })],
      WIDE_FROM, WIDE_TO
    )
    expect(out.ownerExpenses).toBe(50)
    expect(out.ownerShare).toBe(650)  // 700 − 50
    expect(out.epureShare).toBe(50)   // 300 − 50 − 200
  })

  it('ignores loan principal and expenses outside the period', () => {
    const out = computeCarPayout(
      con({ owner_percentage: 50 }),
      [res({ total_amount: 1000, status: 'completed' })],
      [
        tx({ id: 'a', amount: 100 }),
        tx({ id: 'b', amount: 999, category: 'loan_principal' }),
        tx({ id: 'c', amount: 999, transaction_date: '2025-01-01' }),
      ],
      '2026-06-01', '2026-06-30'
    )
    expect(out.expenses).toBe(100)
    expect(out.ownerShare).toBe(450)
  })

  it('respects the period window via overlapsRange', () => {
    const out = computeCarPayout(
      con(),
      [res({ pickup_date: '2026-01-01', return_date: '2026-01-03', status: 'completed', total_amount: 1000 })],
      [],
      '2026-06-01', '2026-06-30'
    )
    expect(out.earnedGross).toBe(0) // outside window
  })

  it('coerces a Supabase numeric string owner_percentage to a real number', () => {
    // Supabase returns `numeric` columns as strings, e.g. "62.00".
    const out = computeCarPayout(
      con({ owner_percentage: '62.00' as unknown as number }),
      [res({ total_amount: 1000, status: 'completed' })],
      [],
      WIDE_FROM, WIDE_TO
    )
    expect(out.ownerPct).toBe(62)          // number, not "62.00"
    expect(out.ownerShare).toBe(620)       // 1000 * 0.62
    expect(out.epureShare).toBe(380)       // 1000 * 0.38
  })
})

describe('groupOwnerPayouts', () => {
  it('groups multiple cars under one owner and sums the payout', () => {
    const groups = groupOwnerPayouts({
      owners: [owner({ id: 'o1' })],
      consignments: [
        con({ id: 'c1', car_id: 26, owner_id: 'o1', owner_percentage: 70 }),
        con({ id: 'c2', car_id: 27, owner_id: 'o1', owner_percentage: 70 }),
      ],
      reservations: [
        res({ car_id: 26, total_amount: 1000, status: 'completed' }),
        res({ id: 'r2', car_id: 27, total_amount: 2000, status: 'completed' }),
      ],
      expenses: [],
    })
    expect(groups).toHaveLength(1)
    expect(groups[0].cars).toHaveLength(2)
    expect(groups[0].totalOwnerShare).toBe(2100) // (1000+2000)*0.70
  })

  it('includes owners with zero cars', () => {
    const groups = groupOwnerPayouts({
      owners: [owner({ id: 'o9', name: 'Empty' })],
      consignments: [], reservations: [], expenses: [],
    })
    expect(groups).toHaveLength(1)
    expect(groups[0].cars).toHaveLength(0)
    expect(groups[0].totalOwnerShare).toBe(0)
  })
})
