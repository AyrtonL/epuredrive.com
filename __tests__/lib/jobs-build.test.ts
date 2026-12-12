import { buildJobs, filterJobs, jobCounts, shiftDate, isJobDate, type JobReservation } from '@/lib/jobs/build'

const DAY = '2026-12-15'
const res = (p: Partial<JobReservation>): JobReservation => ({
  id: 'r1', car_id: 1, booking_code: 'ABC', customer_name: 'Ana', customer_phone: '555',
  pickup_date: DAY, pickup_time: '10:00', return_date: '2026-12-18', return_time: '09:00',
  pickup_location: 'Office', return_location: null, delivery_fee: 0, status: 'confirmed', ...p,
})
const car = (id: number | null) => (id === 1 ? 'Tesla Model 3' : 'BMW X5')

describe('buildJobs', () => {
  it('makes a handoff on pickup day', () => {
    const jobs = buildJobs([res({})], DAY, car)
    expect(jobs.map(j => j.kind)).toEqual(['pickup'])
    expect(jobs[0].vehicle).toBe('Tesla Model 3')
    expect(jobs[0].delivery).toBe(false)
  })
  it('marks a pickup with a delivery fee as a delivery', () => {
    expect(buildJobs([res({ delivery_fee: '75' })], DAY, car)[0].delivery).toBe(true)
  })
  it('makes a return and a cleaning on return day, at the return place', () => {
    const jobs = buildJobs([res({ pickup_date: '2026-12-10', return_date: DAY, return_location: 'Airport' })], DAY, car)
    expect(jobs.map(j => j.kind)).toEqual(['return', 'cleaning'])
    expect(jobs[0].location).toBe('Airport')
  })
  it('keeps the return and cleaning of a trip already completed, never its pickup', () => {
    const jobs = buildJobs([res({ return_date: DAY, status: 'completed' })], DAY, car)
    expect(jobs.map(j => j.kind)).toEqual(['return', 'cleaning'])
  })
  it('skips cancelled bookings', () => {
    expect(buildJobs([res({ status: 'cancelled' })], DAY, car)).toEqual([])
  })
  it('orders by time, untimed last, return before cleaning before pickup', () => {
    const jobs = buildJobs([
      res({ id: 'a', car_id: 2, pickup_time: null }),
      res({ id: 'b', pickup_date: '2026-12-01', return_date: DAY, return_time: '09:00' }),
      res({ id: 'c', pickup_time: '09:00' }),
    ], DAY, car)
    expect(jobs.map(j => `${j.reservationId}:${j.kind}`)).toEqual(['b:return', 'b:cleaning', 'c:pickup', 'a:pickup'])
  })
  it('adds who does it and when it was done from saved rows', () => {
    const jobs = buildJobs([res({})], DAY, car, [
      { reservation_id: 'r1', kind: 'pickup', assigned_to: 'u2', done_at: '2026-12-15T15:00:00Z', done_by: 'u2', note: null },
    ])
    expect(jobs[0].assignedTo).toBe('u2')
    expect(jobs[0].doneAt).toBe('2026-12-15T15:00:00Z')
  })
})

describe('filterJobs and jobCounts', () => {
  const jobs = buildJobs([
    res({ id: 'a' }),
    res({ id: 'b', pickup_date: '2026-12-01', return_date: DAY }),
  ], DAY, car, [
    { reservation_id: 'a', kind: 'pickup', assigned_to: 'me', done_at: null, done_by: null, note: null },
    { reservation_id: 'b', kind: 'return', assigned_to: 'other', done_at: '2026-12-15T14:00:00Z', done_by: 'other', note: null },
  ])
  it('filters mine, not done and nobody yet', () => {
    expect(filterJobs(jobs, 'mine', 'me').map(j => j.key)).toEqual(['a:pickup'])
    expect(filterJobs(jobs, 'open', 'me').length).toBe(2)
    expect(filterJobs(jobs, 'unassigned', 'me').map(j => j.key)).toEqual(['b:cleaning'])
    expect(filterJobs(jobs, 'mine', null)).toEqual([])
  })
  it('counts done and nobody yet', () => {
    expect(jobCounts(jobs)).toEqual({ total: 3, done: 1, unassigned: 1 })
  })
})

describe('dates', () => {
  it('shifts across months and checks dates', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
    expect(isJobDate('2026-12-15')).toBe(true)
    expect(isJobDate('2026-13-01')).toBe(false)
    expect(isJobDate(undefined)).toBe(false)
  })
})
