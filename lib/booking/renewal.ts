// lib/booking/renewal.ts
//
// Monthly renters are handled as one booking per period: when a period is
// paid, the operator completes it and creates the next one (Renew). These
// pure helpers find long rentals that are about to end and don't have their
// next period yet, for the bookings page banner and the 7am digest.

export const RENEWAL_MIN_DAYS = 28
export const RENEWAL_LEAD_DAYS = 3
/** Still-open periods that ended up to this many days ago (not yet paid/closed) keep showing. */
export const RENEWAL_OVERDUE_DAYS = 7

const OPEN_STATUSES = new Set(['pending', 'confirmed', 'active'])
/** Platform bookings are extended on the platform itself, not renewed here. */
const PLATFORM_SOURCES = new Set(['turo', 'upcar'])
const DAY_MS = 86_400_000

export interface RenewalCandidate {
  id: string
  tenant_id: string | null
  car_id: number | null
  customer_name: string | null
  customer_email: string | null
  pickup_date: string | null
  return_date: string | null
  status: string | null
  source?: string | null
}

const isOpen = (status: string | null): boolean => OPEN_STATUSES.has((status ?? '').toLowerCase())

function dayNumber(iso: string): number | null {
  const t = Date.parse(`${iso}T00:00:00Z`)
  return Number.isNaN(t) ? null : Math.round(t / DAY_MS)
}

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

const norm = (s: string | null): string => (s ?? '').trim().toLowerCase()

export function isLongRental(r: Pick<RenewalCandidate, 'pickup_date' | 'return_date'>): boolean {
  if (!r.pickup_date || !r.return_date) return false
  const p = dayNumber(r.pickup_date)
  const ret = dayNumber(r.return_date)
  return p != null && ret != null && ret - p >= RENEWAL_MIN_DAYS
}

function sameCustomer(a: RenewalCandidate, b: RenewalCandidate): boolean {
  if (norm(a.customer_email) && norm(b.customer_email)) return norm(a.customer_email) === norm(b.customer_email)
  return norm(a.customer_name) !== '' && norm(a.customer_name) === norm(b.customer_name)
}

/** Is there already an open booking continuing `r` (same tenant, car and customer, starting on its return date)? */
function hasNextPeriod(r: RenewalCandidate, rows: readonly RenewalCandidate[]): boolean {
  return rows.some(
    (n) =>
      n.id !== r.id &&
      isOpen(n.status) &&
      n.tenant_id === r.tenant_id &&
      n.car_id === r.car_id &&
      n.pickup_date === r.return_date &&
      sameCustomer(r, n),
  )
}

/**
 * Open long rentals returning between `today - RENEWAL_OVERDUE_DAYS` and
 * `today + RENEWAL_LEAD_DAYS` (inclusive) that have no next period yet,
 * soonest first. `rows` must also contain the bookings that could be their
 * next period (see renewalWindow).
 */
export function findRenewalsDue<T extends RenewalCandidate>(rows: readonly T[], today: string): T[] {
  const { from, until } = renewalWindow(today)
  return rows
    .filter(
      (r) =>
        isOpen(r.status) &&
        !PLATFORM_SOURCES.has((r.source ?? '').toLowerCase()) &&
        r.return_date != null &&
        r.return_date >= from &&
        r.return_date <= until &&
        isLongRental(r) &&
        !hasNextPeriod(r, rows),
    )
    .sort((a, b) => (a.return_date ?? '').localeCompare(b.return_date ?? ''))
}

/** Window to load from the DB so findRenewalsDue sees both candidates and their next periods. */
export function renewalWindow(today: string): { from: string; until: string } {
  return { from: addDays(today, -RENEWAL_OVERDUE_DAYS), until: addDays(today, RENEWAL_LEAD_DAYS) }
}
