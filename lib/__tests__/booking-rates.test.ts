import { rentalPrice, minDaysError, mileageOverage } from '@/lib/booking/rates'

describe('rentalPrice', () => {
  it('is daily rate × days with no weekly or monthly rate', () => {
    expect(rentalPrice(5, { dailyRate: 60 })).toEqual({ months: 0, weeks: 0, days: 5, cents: 30000 })
  })
  it('uses the weekly rate for full weeks and daily for the rest', () => {
    expect(rentalPrice(9, { dailyRate: 60, weeklyRate: 350 })).toEqual({ months: 0, weeks: 1, days: 2, cents: 47000 })
  })
  it('charges a week when that is cheaper than the days', () => {
    expect(rentalPrice(6, { dailyRate: 60, weeklyRate: 300 })).toEqual({ months: 0, weeks: 1, days: 0, cents: 30000 })
  })
  it('uses the monthly rate for 30-day blocks', () => {
    const r = rentalPrice(37, { dailyRate: 60, weeklyRate: 350, monthlyRate: 1200 })
    expect(r).toEqual({ months: 1, weeks: 1, days: 0, cents: 155000 })
  })
  it('ignores empty or zero rates', () => {
    expect(rentalPrice(8, { dailyRate: 50, weeklyRate: 0, monthlyRate: null }).cents).toBe(40000)
  })
})

describe('minDaysError', () => {
  it('allows rentals at or above the minimum', () => {
    expect(minDaysError(3, 3)).toBeNull()
    expect(minDaysError(1, null)).toBeNull()
    expect(minDaysError(1, 1)).toBeNull()
  })
  it('rejects shorter rentals', () => {
    expect(minDaysError(2, 3)).toBe('This vehicle has a 3-day minimum rental.')
  })
})

describe('mileageOverage', () => {
  it('is null for unlimited miles', () => {
    expect(mileageOverage({ days: 3, milesPerDay: null, extraMileFee: 0.5, odometerOut: 1000, odometerIn: 2000 })).toBeNull()
  })
  it('gives the allowance before the car is back', () => {
    expect(mileageOverage({ days: 3, milesPerDay: 200, extraMileFee: 0.5, odometerOut: 1000, odometerIn: null }))
      .toEqual({ allowed: 600, driven: null, extraMiles: 0, feeCents: 0 })
  })
  it('charges each mile over the allowance', () => {
    expect(mileageOverage({ days: 3, milesPerDay: 200, extraMileFee: 0.45, odometerOut: 1000, odometerIn: 1750 }))
      .toEqual({ allowed: 600, driven: 750, extraMiles: 150, feeCents: 6750 })
  })
  it('charges nothing when under the allowance', () => {
    expect(mileageOverage({ days: 3, milesPerDay: 200, extraMileFee: 0.45, odometerOut: 1000, odometerIn: 1500 })?.feeCents).toBe(0)
  })
})
