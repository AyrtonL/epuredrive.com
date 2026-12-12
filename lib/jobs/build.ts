// lib/jobs/build.ts
//
// The day's team jobs, built from reservations: a handoff (or delivery) for
// each pickup, a return for each return, and a cleaning after each return.
// Saved rows (team_jobs) only add who does the job and whether it is done.
// Pure, so it can be tested with fixed dates.

export type JobKind = 'pickup' | 'return' | 'cleaning'

export const JOB_OPEN_STATUSES = ['pending', 'confirmed', 'active', 'completed'] as const

export interface JobReservation {
  id: string
  car_id: number | null
  booking_code: string | null
  customer_name: string | null
  customer_phone: string | null
  pickup_date: string | null
  pickup_time: string | null
  return_date: string | null
  return_time: string | null
  pickup_location: string | null
  return_location: string | null
  delivery_fee: number | string | null
  status: string | null
}

export interface SavedJob {
  reservation_id: string
  kind: JobKind
  assigned_to: string | null
  done_at: string | null
  done_by: string | null
  note: string | null
}

export interface Job {
  /** reservation id + kind; stable across days */
  key: string
  reservationId: string
  kind: JobKind
  /** A pickup the company drives to the customer. */
  delivery: boolean
  time: string | null
  customer: string
  phone: string | null
  vehicle: string
  bookingCode: string | null
  location: string | null
  assignedTo: string | null
  doneAt: string | null
  doneBy: string | null
  note: string | null
}

export const jobKey = (reservationId: string, kind: JobKind): string => `${reservationId}:${kind}`

const counts = (status: string | null): boolean =>
  (JOB_OPEN_STATUSES as readonly string[]).includes((status ?? '').toLowerCase())

// Order within a day: by time, untimed last; at the same time a return comes
// before its cleaning, and both before a pickup of the same car.
const KIND_ORDER: Record<JobKind, number> = { return: 0, cleaning: 1, pickup: 2 }

export function buildJobs(
  reservations: readonly JobReservation[],
  date: string,
  carName: (carId: number | null) => string,
  saved: readonly SavedJob[] = [],
): Job[] {
  const savedByKey = new Map(saved.map((s) => [jobKey(s.reservation_id, s.kind), s]))
  const jobs: Job[] = []

  const add = (r: JobReservation, kind: JobKind, time: string | null, location: string | null) => {
    const key = jobKey(r.id, kind)
    const s = savedByKey.get(key)
    jobs.push({
      key,
      reservationId: r.id,
      kind,
      delivery: kind === 'pickup' && Number(r.delivery_fee) > 0,
      time,
      customer: r.customer_name?.trim() || 'Customer',
      phone: r.customer_phone?.trim() || null,
      vehicle: carName(r.car_id),
      bookingCode: r.booking_code,
      location: location?.trim() || null,
      assignedTo: s?.assigned_to ?? null,
      doneAt: s?.done_at ?? null,
      doneBy: s?.done_by ?? null,
      note: s?.note ?? null,
    })
  }

  for (const r of reservations) {
    if (!counts(r.status)) continue
    // A trip that is already completed still needs its return and cleaning
    // checked off that day, but its pickup is long past.
    const completed = (r.status ?? '').toLowerCase() === 'completed'
    if (r.pickup_date === date && !completed) add(r, 'pickup', r.pickup_time, r.pickup_location)
    if (r.return_date === date) {
      const where = r.return_location || r.pickup_location
      add(r, 'return', r.return_time, where)
      add(r, 'cleaning', r.return_time, where)
    }
  }

  return jobs.sort(
    (a, b) =>
      (a.time ?? '99:99').localeCompare(b.time ?? '99:99') ||
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      a.vehicle.localeCompare(b.vehicle),
  )
}

export type JobFilter = 'all' | 'mine' | 'open' | 'unassigned'

export function filterJobs(jobs: readonly Job[], filter: JobFilter, userId: string | null): Job[] {
  switch (filter) {
    case 'mine':
      return jobs.filter((j) => j.assignedTo != null && j.assignedTo === userId)
    case 'open':
      return jobs.filter((j) => !j.doneAt)
    case 'unassigned':
      return jobs.filter((j) => !j.assignedTo && !j.doneAt)
    default:
      return [...jobs]
  }
}

export function jobCounts(jobs: readonly Job[]): { total: number; done: number; unassigned: number } {
  return {
    total: jobs.length,
    done: jobs.filter((j) => j.doneAt).length,
    unassigned: jobs.filter((j) => !j.assignedTo && !j.doneAt).length,
  }
}

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export function isJobDate(v: unknown): v is string {
  return typeof v === 'string' && DATE_RE.test(v) && !Number.isNaN(new Date(`${v}T12:00:00Z`).getTime())
}

/** YYYY-MM-DD shifted by n days (calendar days, no time zone drift). */
export function shiftDate(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function isJobKind(v: unknown): v is JobKind {
  return v === 'pickup' || v === 'return' || v === 'cleaning'
}
