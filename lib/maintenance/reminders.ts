// lib/maintenance/reminders.ts
//
// Which "next service" reminders still count, and where each car stands.
//
// Every service record can carry a reminder (next date and/or next mileage).
// When the same service is logged again for the same car (the next oil change,
// say), the newer record replaces the older one's reminder. Before this, every
// old record kept its reminder forever, so a car showed "overdue" for an oil
// change that had already been done.

export const GENERAL_SERVICE_TYPE = 'general'

/** Days ahead that count as "due soon" by date. */
export const SOON_DAYS = 14
/** Miles left that count as "due soon" by mileage. */
export const SOON_MILES = 1000

export interface ServiceReminderRow {
  id: string | number
  car_id: number | null
  service_type: string | null
  service_date: string | null
  created_at?: string | null
  next_service_date: string | null
  next_service_mileage: number | null
}

export type DueState = 'overdue' | 'soon' | 'ok'

const typeKey = (t: string | null | undefined) => (t && t.trim() ? t.trim() : GENERAL_SERVICE_TYPE)

/** Newest first: by service date, then by when the record was created. */
function newerFirst(a: ServiceReminderRow, b: ServiceReminderRow): number {
  const d = (b.service_date ?? '').localeCompare(a.service_date ?? '')
  if (d !== 0) return d
  return (b.created_at ?? '').localeCompare(a.created_at ?? '')
}

/**
 * The latest record for each car + service type, kept only when it carries a
 * reminder. Older records of the same type are dropped, because the newer one
 * replaces their reminder.
 */
export function currentReminders<T extends ServiceReminderRow>(services: readonly T[]): T[] {
  const latest = new Map<string, T>()
  for (const s of [...services].sort(newerFirst)) {
    if (s.car_id == null) continue
    const key = `${s.car_id}|${typeKey(s.service_type)}`
    if (!latest.has(key)) latest.set(key, s)
  }
  return Array.from(latest.values()).filter((s) => s.next_service_date || s.next_service_mileage != null)
}

/** Adds n days to a YYYY-MM-DD string (calendar math, no time zone shift). */
export function addDaysISO(iso: string, n: number): string {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function dateState(nextDate: string | null | undefined, today: string): DueState | null {
  if (!nextDate) return null
  const day = nextDate.slice(0, 10)
  if (day < today) return 'overdue'
  if (day <= addDaysISO(today, SOON_DAYS)) return 'soon'
  return 'ok'
}

export function mileageState(nextMileage: number | null | undefined, carMileage: number | null | undefined): DueState | null {
  if (nextMileage == null || carMileage == null) return null
  const remaining = nextMileage - carMileage
  if (remaining <= 0) return 'overdue'
  if (remaining <= SOON_MILES) return 'soon'
  return 'ok'
}

const RANK: Record<DueState, number> = { overdue: 2, soon: 1, ok: 0 }

export function worstState(...states: (DueState | null)[]): DueState | null {
  let worst: DueState | null = null
  for (const s of states) if (s && (worst == null || RANK[s] > RANK[worst])) worst = s
  return worst
}

export interface CarDue {
  /** Earliest reminder date that still counts for this car. */
  nextDate: string | null
  /** Lowest reminder mileage that still counts for this car. */
  nextMileage: number | null
  /** Miles left to nextMileage (negative when past it). */
  remainingMiles: number | null
  state: DueState | null
}

/** Where one car stands, using only reminders that still count. */
export function carDue(
  carId: number,
  carMileage: number | null | undefined,
  reminders: readonly ServiceReminderRow[],
  today: string,
): CarDue {
  let nextDate: string | null = null
  let nextMileage: number | null = null
  for (const r of reminders) {
    if (r.car_id !== carId) continue
    if (r.next_service_date) {
      const day = r.next_service_date.slice(0, 10)
      if (nextDate == null || day < nextDate) nextDate = day
    }
    if (r.next_service_mileage != null && (nextMileage == null || r.next_service_mileage < nextMileage)) {
      nextMileage = r.next_service_mileage
    }
  }
  const remainingMiles = nextMileage != null && carMileage != null ? nextMileage - carMileage : null
  return {
    nextDate,
    nextMileage,
    remainingMiles,
    state: worstState(dateState(nextDate, today), mileageState(nextMileage, carMileage)),
  }
}
