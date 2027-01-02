import {
  monthBounds,
  ownerExpenseLines,
  ownerMonthStatement,
  ownerPortalLang,
  ownerPortalLink,
  ownerRangeStatement,
  ownerTripsPart,
  ALL_TIME,
  ownerPortalToken,
  recentMonths,
  isMonth,
  verifyOwnerPortalToken,
} from '@/lib/consignments/owner-portal'
import type { Consignment, Reservation, Transaction } from '@/lib/supabase/types'

const OWNER_ID = '0b4f6c2e-8d1a-4c3b-9e7f-1a2b3c4d5e6f'

function res(p: Partial<Reservation>): Reservation {
  return {
    id: 'r1', booking_code: 'B', car_id: 26, customer_name: 'C',
    pickup_date: '2026-06-10', return_date: '2026-06-12',
    total_amount: 1000, status: 'completed', ...p,
  } as Reservation
}
function con(p: Partial<Consignment> = {}): Consignment {
  return {
    id: 'c1', car_id: 26, owner_id: OWNER_ID,
    owner_name: null, owner_email: null, owner_phone: null,
    owner_percentage: 70, contract_start: null, contract_end: null,
    notes: null, tenant_id: 't1', ...p,
  } as Consignment
}
function tx(p: Partial<Transaction> = {}): Transaction {
  return { id: 'x1', transaction_date: '2026-06-11', type: 'expense',
    category: 'fuel', amount: 100, description: null, car_id: 26, ...p } as Transaction
}

describe('owner portal link', () => {
  const OLD_ENV = process.env
  beforeEach(() => { process.env = { ...OLD_ENV, OWNER_PORTAL_SECRET: 'test-secret' } })
  afterAll(() => { process.env = OLD_ENV })

  it('round-trips the owner id and version', () => {
    const token = ownerPortalToken(OWNER_ID, 3)
    expect(verifyOwnerPortalToken(token)).toEqual({ ownerId: OWNER_ID, version: 3 })
  })

  it('rejects a changed version, owner or signature', () => {
    const token = ownerPortalToken(OWNER_ID, 3)
    const [id, , sig] = token.split('.')
    expect(verifyOwnerPortalToken(`${id}.4.${sig}`)).toBeNull()
    expect(verifyOwnerPortalToken(`${id.replace('0b4f', '1b4f')}.3.${sig}`)).toBeNull()
    expect(verifyOwnerPortalToken(`${id}.3.${sig.replace(/^./, sig[0] === 'a' ? 'b' : 'a')}`)).toBeNull()
    expect(verifyOwnerPortalToken('garbage')).toBeNull()
    expect(verifyOwnerPortalToken(`${id}.0.${sig}`)).toBeNull()
  })

  it('rejects a token signed with another secret', () => {
    const token = ownerPortalToken(OWNER_ID, 1)
    process.env.OWNER_PORTAL_SECRET = 'other-secret'
    expect(verifyOwnerPortalToken(token)).toBeNull()
  })

  it('builds the site link', () => {
    expect(ownerPortalLink('https://epuredrive.com', 'acme', 'tok')).toBe('https://epuredrive.com/sites/acme/owner/tok')
  })
})

describe('months', () => {
  it('gives the first and last day', () => {
    expect(monthBounds('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(monthBounds('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(monthBounds('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('lists recent months newest first across a year end', () => {
    expect(recentMonths('2027-02', 4)).toEqual(['2027-02', '2027-01', '2026-12', '2026-11'])
  })

  it('validates YYYY-MM', () => {
    expect(isMonth('2026-12')).toBe(true)
    expect(isMonth('2026-13')).toBe(false)
    expect(isMonth('2026-1')).toBe(false)
    expect(isMonth(undefined)).toBe(false)
  })
})

describe('ownerMonthStatement', () => {
  it('counts a trip that crosses months only in the month it ended', () => {
    const trip = res({ pickup_date: '2026-05-28', return_date: '2026-06-03', total_amount: 1000 })
    const may = ownerMonthStatement([con()], [trip], [], '2026-05')
    const june = ownerMonthStatement([con()], [trip], [], '2026-06')
    expect(may.earnedGross).toBe(0)
    expect(may.trips).toBe(0)
    expect(june.earnedGross).toBe(1000)
    expect(june.trips).toBe(1)
    expect(june.ownerShare).toBe(700)
  })

  it('nets the owner part of that month\'s expenses and sums cars', () => {
    const cars = [con(), con({ id: 'c2', car_id: 27, owner_percentage: 50 })]
    const trips = [res({}), res({ id: 'r2', car_id: 27, total_amount: 400 })]
    const costs = [tx({ amount: 100 }), tx({ id: 'x2', transaction_date: '2026-07-01', amount: 999 })]
    const june = ownerMonthStatement(cars, trips, costs, '2026-06')
    expect(june.earnedGross).toBe(1400)
    expect(june.ownerExpenses).toBe(70)          // 100 * 70%, July cost left out
    expect(june.ownerShare).toBe(700 - 70 + 200) // car 26 + car 27
    expect(june.trips).toBe(2)
  })

  it('keeps active trips out of the share', () => {
    const june = ownerMonthStatement([con()], [res({ status: 'active' })], [], '2026-06')
    expect(june.earnedGross).toBe(0)
    expect(june.activeOwnerShare).toBe(700)
    expect(june.trips).toBe(0)
  })
})

describe('ownerExpenseLines', () => {
  it('lists the month\'s costs on the owner\'s cars with the owner part, newest first', () => {
    const month = ownerMonthStatement([con()], [], [], '2026-06')
    const lines = ownerExpenseLines(month, [
      tx({ id: 'a', transaction_date: '2026-06-02', amount: 50 }),
      tx({ id: 'b', transaction_date: '2026-06-20', amount: 200 }),
      tx({ id: 'c', transaction_date: '2026-06-05', car_id: 99 }),
      tx({ id: 'd', transaction_date: '2026-07-01' }),
    ])
    expect(lines.map((l) => l.id)).toEqual(['b', 'a'])
    expect(lines[0].ownerAmount).toBe(140)
    expect(lines[1].ownerAmount).toBe(35)
    expect(lines[0].customPct).toBe(false)
    expect(lines[0].note).toBeNull()
  })

  it('flags an expense with its own owner % and passes its note through', () => {
    const month = ownerMonthStatement([con()], [], [], '2026-06')
    const [line] = ownerExpenseLines(month, [
      tx({ id: 'e', transaction_date: '2026-06-03', amount: 100, owner_expense_percentage: 100, notes: '  Title transfer  ' }),
    ])
    expect(line.ownerPct).toBe(100)
    expect(line.usualPct).toBe(70)
    expect(line.customPct).toBe(true)
    expect(line.ownerAmount).toBe(100)
    expect(line.note).toBe('Title transfer')
  })
})

describe('ownerRangeStatement', () => {
  const cars = [con(), con({ id: 'c2', car_id: 27, owner_percentage: 50 })]
  const trips = [
    res({ id: 'a', pickup_date: '2025-12-28', return_date: '2026-01-02', total_amount: 1000 }),
    res({ id: 'b', pickup_date: '2026-06-10', return_date: '2026-06-12', total_amount: 500 }),
    res({ id: 'c', car_id: 27, pickup_date: '2026-03-01', return_date: '2026-03-04', total_amount: 400 }),
    res({ id: 'd', car_id: 27, pickup_date: '2025-05-01', return_date: '2025-05-03', total_amount: 200 }),
  ]
  const costs = [tx({ amount: 100, transaction_date: '2026-06-11' }), tx({ id: 'x2', car_id: 27, amount: 40, transaction_date: '2025-05-02' })]

  it('adds up to the same as the months inside it', () => {
    const year = ownerRangeStatement(cars, trips, costs, '2026-01-01', '2026-12-31')
    const months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) =>
      ownerMonthStatement(cars, trips, costs, `2026-${m}`),
    )
    expect(year.earnedGross).toBe(1900)
    expect(year.trips).toBe(3)
    expect(year.ownerShare).toBeCloseTo(months.reduce((s, m) => s + m.ownerShare, 0))
    expect(year.ownerShare).toBeCloseTo(700 + 350 - 70 + 200)
  })

  it('counts everything since the start, per car', () => {
    const all = ownerRangeStatement(cars, trips, costs, ALL_TIME.from, ALL_TIME.to)
    expect(all.earnedGross).toBe(2100)
    expect(all.trips).toBe(4)
    expect(all.cars.map((c) => c.trips)).toEqual([2, 2])
    expect(all.cars[1].ownerShare).toBeCloseTo(200 + 100 - 20)
    expect(ownerTripsPart(all)).toBeCloseTo(all.ownerShare + all.ownerExpenses)
  })
})

describe('ownerPortalLang', () => {
  it('uses the page choice, then the saved language, then the browser', () => {
    expect(ownerPortalLang('es', 'en', 'en')).toBe('es')
    expect(ownerPortalLang(undefined, 'es', 'en')).toBe('es')
    expect(ownerPortalLang('fr', null, 'en')).toBe('en')
    expect(ownerPortalLang(null, 'xx', 'es')).toBe('es')
  })
})
