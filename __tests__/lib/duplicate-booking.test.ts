// __tests__/lib/duplicate-booking.test.ts
import { buildDuplicateDraft, nextPeriod } from '@/lib/booking/duplicate'
import type { Reservation } from '@/lib/supabase/types'

function res(p: Partial<Reservation>): Reservation {
  return {
    id: 'r1', booking_code: 'ABC123', car_id: 7, customer_name: 'Jane Doe',
    customer_email: 'jane@example.com', customer_phone: '555-0100',
    pickup_date: '2026-11-01', pickup_time: '10:00',
    return_date: '2026-12-01', return_time: '10:00',
    total_amount: 1200, status: 'completed', source: 'admin',
    ...p,
  } as Reservation
}

describe('nextPeriod', () => {
  it('rolls a calendar month forward by calendar month', () => {
    expect(nextPeriod('2026-11-01', '2026-12-01')).toEqual({ pickup: '2026-12-01', return: '2027-01-01' })
  })

  it('keeps month-based periods on the same day even when months differ in length', () => {
    expect(nextPeriod('2026-01-15', '2026-02-15')).toEqual({ pickup: '2026-02-15', return: '2026-03-15' })
  })

  it('clamps to the end of a shorter month', () => {
    expect(nextPeriod('2026-12-31', '2027-01-31')).toEqual({ pickup: '2027-01-31', return: '2027-02-28' })
  })

  it('uses the same number of days for non-monthly rentals', () => {
    expect(nextPeriod('2026-06-10', '2026-06-17')).toEqual({ pickup: '2026-06-17', return: '2026-06-24' })
  })

  it('handles same-day rentals', () => {
    expect(nextPeriod('2026-06-10', '2026-06-10')).toEqual({ pickup: '2026-06-10', return: '2026-06-10' })
  })

  it('returns null when dates are missing or invalid', () => {
    expect(nextPeriod(null, '2026-06-10')).toBeNull()
    expect(nextPeriod('2026-06-10', null)).toBeNull()
    expect(nextPeriod('bad', '2026-06-10')).toBeNull()
  })
})

describe('buildDuplicateDraft', () => {
  it('copies customer, car and price into the next period as a new pending booking', () => {
    const draft = buildDuplicateDraft(res({ license_number: 'D123', security_deposit: 300, payment_method: 'cash' }))
    expect(draft).toMatchObject({
      car_id: 7,
      customer_name: 'Jane Doe',
      customer_email: 'jane@example.com',
      license_number: 'D123',
      total_amount: 1200,
      security_deposit: 300,
      payment_method: 'cash',
      pickup_date: '2026-12-01',
      pickup_time: '10:00',
      return_date: '2027-01-01',
      return_time: '10:00',
      status: 'pending',
      source: 'admin',
    })
  })

  it('never carries identity, agreement, payment or vehicle-state fields', () => {
    const draft = buildDuplicateDraft(res({
      agreement_token: 'tok', agreement_signed_at: '2026-11-01', stripe_payment_id: 'pi_1',
      odometer_out: 1000, odometer_in: 2000, fuel_out: 'Full', damage_checkin: 'scratch',
      amount_outstanding: 50, google_calendar_event_id: 'evt',
    }))
    for (const key of [
      'id', 'booking_code', 'tenant_id', 'created_at', 'agreement_token', 'agreement_signed_at',
      'stripe_payment_id', 'odometer_out', 'odometer_in', 'fuel_out', 'damage_checkin',
      'amount_outstanding', 'google_calendar_event_id',
    ]) {
      expect(draft).not.toHaveProperty(key)
    }
  })

  it('leaves dates empty when the original has none', () => {
    const draft = buildDuplicateDraft(res({ pickup_date: null, return_date: null }))
    expect(draft.pickup_date).toBeNull()
    expect(draft.return_date).toBeNull()
  })

  it('falls back to admin source for platform bookings (Turo/Upcar) since the copy is created by hand', () => {
    expect(buildDuplicateDraft(res({ source: 'turo' })).source).toBe('admin')
    expect(buildDuplicateDraft(res({ source: 'website' })).source).toBe('website')
  })
})
