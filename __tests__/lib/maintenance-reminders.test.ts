import { currentReminders, carDue, dateState, mileageState, addDaysISO } from '@/lib/maintenance/reminders'

const row = (o: Partial<Parameters<typeof currentReminders>[0][number]>) => ({
  id: Math.random().toString(),
  car_id: 1,
  service_type: 'oil_change',
  service_date: '2026-01-01',
  created_at: null,
  next_service_date: null,
  next_service_mileage: null,
  ...o,
})

describe('currentReminders', () => {
  it('drops an older reminder once the same service is logged again', () => {
    const old = row({ service_date: '2026-01-10', next_service_date: '2026-04-10' })
    const fresh = row({ service_date: '2026-04-12', next_service_date: '2026-07-12' })
    expect(currentReminders([old, fresh])).toEqual([fresh])
  })

  it('keeps reminders of different service types and cars', () => {
    const oil = row({ next_service_date: '2026-04-10' })
    const tires = row({ service_type: 'tires', next_service_mileage: 50000 })
    const otherCar = row({ car_id: 2, next_service_date: '2026-03-01' })
    expect(currentReminders([oil, tires, otherCar])).toHaveLength(3)
  })

  it('treats a missing type as general', () => {
    const a = row({ service_type: null, service_date: '2026-01-01', next_service_date: '2026-02-01' })
    const b = row({ service_type: 'general', service_date: '2026-03-01', next_service_date: '2026-06-01' })
    expect(currentReminders([a, b])).toEqual([b])
  })

  it('a newer record without a reminder clears the old one', () => {
    const old = row({ service_date: '2026-01-10', next_service_date: '2026-04-10' })
    const fresh = row({ service_date: '2026-04-12' })
    expect(currentReminders([old, fresh])).toEqual([])
  })
})

describe('due states', () => {
  it('reads dates', () => {
    expect(dateState('2026-12-09', '2026-12-10')).toBe('overdue')
    expect(dateState('2026-12-10', '2026-12-10')).toBe('soon')
    expect(dateState(addDaysISO('2026-12-10', 14), '2026-12-10')).toBe('soon')
    expect(dateState(addDaysISO('2026-12-10', 15), '2026-12-10')).toBe('ok')
  })

  it('reads mileage', () => {
    expect(mileageState(50000, 50000)).toBe('overdue')
    expect(mileageState(50000, 49000)).toBe('soon')
    expect(mileageState(50000, 48000)).toBe('ok')
    expect(mileageState(50000, null)).toBeNull()
  })

  it('takes the worst of date and mileage for a car', () => {
    const reminders = [
      row({ next_service_date: '2027-06-01' }),
      row({ service_type: 'tires', next_service_mileage: 60000 }),
    ]
    const due = carDue(1, 60500, reminders, '2026-12-10')
    expect(due).toEqual({ nextDate: '2027-06-01', nextMileage: 60000, remainingMiles: -500, state: 'overdue' })
  })
})
