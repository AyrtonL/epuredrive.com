// __tests__/lib/renewal.test.ts
import { findRenewalsDue, isLongRental, RENEWAL_LEAD_DAYS, type RenewalCandidate } from '@/lib/booking/renewal'

const TODAY = '2026-12-02'

function res(p: Partial<RenewalCandidate>): RenewalCandidate {
  return {
    id: 'r1', tenant_id: 't1', car_id: 7,
    customer_name: 'Jane Doe', customer_email: 'jane@example.com',
    pickup_date: '2026-11-04', return_date: '2026-12-04',
    status: 'active',
    ...p,
  }
}

describe('isLongRental', () => {
  it('is true for 28+ day rentals', () => {
    expect(isLongRental(res({ pickup_date: '2026-11-01', return_date: '2026-11-29' }))).toBe(true)
    expect(isLongRental(res({ pickup_date: '2026-02-01', return_date: '2026-03-01' }))).toBe(true)
  })

  it('is false for short or undated rentals', () => {
    expect(isLongRental(res({ pickup_date: '2026-11-01', return_date: '2026-11-28' }))).toBe(false)
    expect(isLongRental(res({ pickup_date: null }))).toBe(false)
    expect(isLongRental(res({ return_date: null }))).toBe(false)
  })
})

describe('findRenewalsDue', () => {
  it('lists open long rentals ending from a week ago through the lead window', () => {
    const rows = [
      res({ id: 'stale', pickup_date: '2026-10-24', return_date: '2026-11-24' }),
      res({ id: 'today', pickup_date: '2026-11-02', return_date: TODAY }),
      res({ id: 'edge', pickup_date: '2026-11-05', return_date: '2026-12-05' }),
      res({ id: 'later', pickup_date: '2026-11-06', return_date: '2026-12-06' }),
      res({ id: 'overdue', pickup_date: '2026-11-01', return_date: '2026-12-01' }),
    ]
    expect(RENEWAL_LEAD_DAYS).toBe(3)
    expect(findRenewalsDue(rows, TODAY).map((r) => r.id)).toEqual(['overdue', 'today', 'edge'])
  })

  it('sorts by return date', () => {
    const rows = [
      res({ id: 'b', return_date: '2026-12-04' }),
      res({ id: 'a', return_date: '2026-12-03', pickup_date: '2026-11-03' }),
    ]
    expect(findRenewalsDue(rows, TODAY).map((r) => r.id)).toEqual(['a', 'b'])
  })

  it('skips short rentals, closed bookings and Turo/Upcar bookings', () => {
    const rows = [
      res({ id: 'short', pickup_date: '2026-11-30' }),
      res({ id: 'done', status: 'completed' }),
      res({ id: 'cancel', status: 'cancelled' }),
      res({ id: 'turo', source: 'turo' }),
      res({ id: 'upcar', source: 'Upcar' }),
    ]
    expect(findRenewalsDue(rows, TODAY)).toEqual([])
  })

  it('skips a rental whose next period already exists (same car, same customer)', () => {
    const rows = [
      res({ id: 'cur' }),
      res({ id: 'next', pickup_date: '2026-12-04', return_date: '2027-01-04', status: 'pending', customer_email: 'JANE@example.com ' }),
    ]
    expect(findRenewalsDue(rows, TODAY)).toEqual([])
  })

  it('matches the next period by name when there is no email', () => {
    const rows = [
      res({ id: 'cur', customer_email: null }),
      res({ id: 'next', pickup_date: '2026-12-04', return_date: '2027-01-04', customer_email: null, customer_name: ' jane doe' }),
    ]
    expect(findRenewalsDue(rows, TODAY)).toEqual([])
  })

  it('still flags it when the next booking on that car is someone else or another tenant', () => {
    const rows = [
      res({ id: 'cur' }),
      res({ id: 'other', pickup_date: '2026-12-04', customer_name: 'Bob', customer_email: 'bob@example.com' }),
      res({ id: 'xt', tenant_id: 't2', pickup_date: '2026-12-04' }),
    ]
    expect(findRenewalsDue(rows, TODAY).map((r) => r.id)).toEqual(['cur'])
  })

  it('ignores a cancelled next period', () => {
    const rows = [
      res({ id: 'cur' }),
      res({ id: 'next', pickup_date: '2026-12-04', return_date: '2027-01-04', status: 'cancelled' }),
    ]
    expect(findRenewalsDue(rows, TODAY).map((r) => r.id)).toEqual(['cur'])
  })
})
