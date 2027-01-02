// lib/consignments/owner-portal.ts
//
// Owner portal: a private, read-only page where a consignment owner sees their
// own cars, earnings, expenses and share, without an account.
//
// The link carries `ownerId.version.signature`, an HMAC of the owner id and
// consignment_owners.portal_version. Turning the portal off, or bumping the
// version ("make a new link"), stops every older link at once. The page reads
// with the admin client, but only ever for the one owner inside a valid token,
// so the owner never gets access to the rest of the tenant's data.

import crypto from 'crypto'
import type { Consignment, Reservation, Transaction } from '@/lib/supabase/types'
import { isOperatingExpense } from '@/lib/expenses/recurring'
import { computeCarPayout, type CarPayout } from '@/lib/consignments/payouts'
import { expenseOwnerPct, ownerExpenseAmount, ownerExpensePct } from '@/lib/consignments/split'
import { getEffectivePlan, isPlanAtLeast, type PlanAccess } from '@/lib/plan/effective-plan'
import type { SiteLang } from '@/lib/i18n/site'

/** Lowest plan that includes the owner portal. */
export const OWNER_PORTAL_MIN_PLAN = 'pro'

export function ownerPortalAllowed(tenant: PlanAccess | null | undefined): boolean {
  return isPlanAtLeast(getEffectivePlan(tenant ?? null), OWNER_PORTAL_MIN_PLAN)
}

// ── Signed link ──────────────────────────────────────────────────────────────

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function secret(): string | null {
  return process.env.OWNER_PORTAL_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null
}

function sign(ownerId: string, version: number, key: string): string {
  return crypto.createHmac('sha256', key).update(`owner-portal:${ownerId}:${version}`).digest('hex')
}

/** `ownerId.version.signature`. Unguessable without the server secret. */
export function ownerPortalToken(ownerId: string, version: number): string {
  const key = secret()
  if (!key) throw new Error('Owner portal links are not configured')
  return `${ownerId}.${version}.${sign(ownerId, version, key)}`
}

/** The owner id and link version inside a valid token, or null. */
export function verifyOwnerPortalToken(token: string): { ownerId: string; version: number } | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [ownerId, versionText, sig] = parts
  if (!UUID.test(ownerId) || !/^[1-9]\d{0,8}$/.test(versionText) || !/^[a-f0-9]{64}$/.test(sig)) return null
  const key = secret()
  if (!key) return null
  const version = Number(versionText)
  const expected = Buffer.from(sign(ownerId, version, key), 'hex')
  const actual = Buffer.from(sig, 'hex')
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null
  return { ownerId, version }
}

export function ownerPortalLink(appUrl: string, slug: string, token: string): string {
  return `${appUrl}/sites/${encodeURIComponent(slug)}/owner/${token}`
}

// ── Monthly statement ────────────────────────────────────────────────────────

/** 'YYYY-MM' → first and last day of that month. */
export function monthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const mm = String(m).padStart(2, '0')
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` }
}

/** The `count` months ending with `current` ('YYYY-MM'), newest first. */
export function recentMonths(current: string, count: number): string[] {
  const [y, m] = current.split('-').map(Number)
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1))
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export function isMonth(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

/**
 * The day a trip counts toward: its return date (when the money is earned),
 * or its pickup date while it has none.
 */
function tripDay(r: Pick<Reservation, 'pickup_date' | 'return_date'>): string | null {
  return r.return_date ?? r.pickup_date ?? null
}

export interface CarMonth extends CarPayout {
  /** Completed trips that ended in the period. */
  trips: number
}

/** An owner's totals over a period: every trip lands in the period it ended. */
export interface OwnerTotals {
  cars: CarMonth[]
  earnedGross: number
  ownerExpenses: number
  ownerShare: number
  activeOwnerShare: number
  trips: number
}

export interface OwnerMonth extends OwnerTotals {
  month: string
}

/** Start and end of all time, for the portal's "since the start" totals. */
export const ALL_TIME = { from: '0001-01-01', to: '9999-12-31' } as const

/**
 * One owner's totals from `from` to `to` (YYYY-MM-DD, inclusive). A trip counts
 * in the period it ended, so adding up months gives the same as the whole
 * range, and the year and "since the start" totals match the monthly ones.
 */
export function ownerRangeStatement(
  consignments: readonly Consignment[],
  reservations: readonly Reservation[],
  expenses: readonly Transaction[],
  from: string,
  to: string,
): OwnerTotals {
  const inRange = reservations.filter((r) => {
    const day = tripDay(r)
    return day != null && day >= from && day <= to
  })

  const cars: CarMonth[] = consignments.map((c) => {
    const payout = computeCarPayout(c, inRange, expenses, from, to)
    const trips = inRange.filter(
      (r) => r.car_id === c.car_id && (r.status ?? '').toLowerCase() === 'completed',
    ).length
    return { ...payout, trips }
  })

  const sum = (pick: (c: CarMonth) => number) => cars.reduce((s, c) => s + pick(c), 0)
  return {
    cars,
    earnedGross: sum((c) => c.earnedGross),
    ownerExpenses: sum((c) => c.ownerExpenses),
    ownerShare: sum((c) => c.ownerShare),
    activeOwnerShare: sum((c) => c.activeOwnerShare),
    trips: sum((c) => c.trips),
  }
}

/**
 * One owner's statement for a month. Unlike the Consignments page's date
 * filter (which counts every trip that overlaps the range), each trip lands in
 * exactly one month here, the month it ended, so a trip from Nov 28 to Dec 3
 * is never paid twice across two monthly statements.
 */
export function ownerMonthStatement(
  consignments: readonly Consignment[],
  reservations: readonly Reservation[],
  expenses: readonly Transaction[],
  month: string,
): OwnerMonth {
  const { from, to } = monthBounds(month)
  return { month, ...ownerRangeStatement(consignments, reservations, expenses, from, to) }
}

/** The owner's part of the trips: their share before expenses are taken out. */
export function ownerTripsPart(t: Pick<CarPayout, 'ownerShare' | 'ownerExpenses'>): number {
  return t.ownerShare + t.ownerExpenses
}

/**
 * The portal's language: the ?lang= the owner picked on the page, then the
 * language the company saved for this owner, then the owner's browser.
 */
export function ownerPortalLang(
  param: string | null | undefined,
  saved: string | null | undefined,
  fallback: SiteLang,
): SiteLang {
  if (param === 'en' || param === 'es') return param
  if (saved === 'en' || saved === 'es') return saved
  return fallback
}

export interface OwnerExpenseLine {
  id: string
  date: string | null
  carId: number | null
  category: string | null
  description: string | null
  amount: number
  /** The owner's part of this expense. */
  ownerAmount: number
  /** The owner's % of this expense. */
  ownerPct: number
  /** The car's usual expense % from the consignment. */
  usualPct: number
  /** True when this expense uses a different % than the car's usual one. */
  customPct: boolean
  /** Note on the expense, shown to the owner. */
  note: string | null
}

/** The expense lines behind an owner's month, newest first. */
export function ownerExpenseLines(month: OwnerMonth, expenses: readonly Transaction[]): OwnerExpenseLine[] {
  const { from, to } = monthBounds(month.month)
  const byCar = new Map(month.cars.map((c) => [c.consignment.car_id, c]))
  return expenses
    .filter((e) => {
      const d = e.transaction_date ?? ''
      return e.car_id != null && byCar.has(e.car_id) && isOperatingExpense(e) && d >= from && d <= to
    })
    .map((e) => {
      const car = byCar.get(e.car_id)!
      const ownerPct = expenseOwnerPct(e, car.consignment)
      const usualPct = ownerExpensePct(car.consignment)
      return {
        id: e.id,
        date: e.transaction_date,
        carId: e.car_id,
        category: e.category,
        description: e.description,
        amount: Number(e.amount) || 0,
        ownerAmount: ownerExpenseAmount(e, car.consignment),
        ownerPct,
        usualPct,
        customPct: Math.abs(ownerPct - usualPct) > 0.001,
        note: e.notes?.trim() || null,
      }
    })
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
}
