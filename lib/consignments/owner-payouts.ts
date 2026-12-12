// lib/consignments/owner-payouts.ts
//
// Pure helpers for owner payouts: payments the operator recorded as paid to a
// consignment owner. Recording a payout moves no money.

import type { OwnerPayout } from '@/lib/supabase/types'

export interface OwnerPayoutInput {
  owner_id: string
  amount: number
  /** YYYY-MM-DD */
  paid_on: string
  /** YYYY-MM, or null */
  period_month: string | null
  method: string | null
  note: string | null
}

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const MAX_AMOUNT = 10_000_000

const clean = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim().slice(0, max)
  return t.length ? t : null
}

/** Check and tidy a payout before it is saved. Returns an error message or the clean row. */
export function validateOwnerPayout(
  raw: Partial<Record<keyof OwnerPayoutInput, unknown>>,
): { ok: true; value: OwnerPayoutInput } | { ok: false; error: string } {
  const ownerId = typeof raw.owner_id === 'string' ? raw.owner_id.trim() : ''
  if (!ownerId) return { ok: false, error: 'Pick an owner.' }

  const amount = Math.round(Number(raw.amount) * 100) / 100
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'Enter an amount above $0.' }
  if (amount > MAX_AMOUNT) return { ok: false, error: 'That amount looks too large.' }

  const paidOn = typeof raw.paid_on === 'string' ? raw.paid_on.trim() : ''
  if (!DATE_RE.test(paidOn)) return { ok: false, error: 'Pick the date it was paid.' }

  const period = clean(raw.period_month, 7)
  if (period && !MONTH_RE.test(period)) return { ok: false, error: 'The month must look like 2026-11.' }

  return {
    ok: true,
    value: {
      owner_id: ownerId,
      amount,
      paid_on: paidOn,
      period_month: period,
      method: clean(raw.method, 60),
      note: clean(raw.note, 500),
    },
  }
}

const num = (v: unknown): number => Number(v) || 0

/** Total paid per owner id. */
export function paidByOwner(payouts: readonly OwnerPayout[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const p of payouts) out.set(p.owner_id, (out.get(p.owner_id) ?? 0) + num(p.amount))
  for (const [k, v] of Array.from(out)) out.set(k, Math.round(v * 100) / 100)
  return out
}

/** Payouts for one owner, newest first. */
export function payoutsForOwner(payouts: readonly OwnerPayout[], ownerId: string): OwnerPayout[] {
  return payouts
    .filter((p) => p.owner_id === ownerId)
    .sort((a, b) => (b.paid_on.localeCompare(a.paid_on)) || String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))
}

/**
 * What is still owed to the owner: their all-time share minus what was paid.
 * Positive = the operator still owes the owner; negative = paid ahead, or the
 * owner owes (their share itself is negative).
 */
export function ownerBalance(allTimeOwnerShare: number, paid: number): number {
  return Math.round((allTimeOwnerShare - paid) * 100) / 100
}

/** "2026-11" → "Nov 2026" / "nov 2026". */
export function formatPeriodMonth(period: string | null | undefined, lang: 'en' | 'es' = 'en'): string {
  if (!period || !MONTH_RE.test(period)) return ''
  const [y, m] = period.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1, 1))
  return d.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}
