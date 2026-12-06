// lib/consignments/split.ts
//
// The one consignment split formula, shared by the Consignments page, ROI,
// Reports and P&L so every screen agrees.
//
//   owner share  = revenue × revenuePct − expenses × expensePct
//   éPure share  = revenue × (1 − revenuePct) − expenses × (1 − expensePct)
//
// revenuePct  = consignments.owner_percentage (owner's cut of the rental revenue)
// expensePct  = consignments.owner_expense_percentage (owner's general cut of
//               the car's expenses). NULL means "same as revenuePct", which is
//               the classic "split the net" deal: (revenue − expenses) × revenuePct.
//               A single expense can override it with
//               transactions.owner_expense_percentage (e.g. title transfer 100%).
//
// The owner share is NOT floored at zero: when a car's expenses outrun its
// revenue, a negative owner share is what the owner owes back (or what gets
// carried against their next payout). Flooring it used to drop those expenses
// from every calculation.

export interface ConsignmentPcts {
  owner_percentage: number | string | null
  owner_expense_percentage?: number | string | null
}

export const DEFAULT_OWNER_PCT = 70

/** Supabase returns `numeric` as a string; coerce and clamp to 0–100. */
export function pct(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n)) return null
  return Math.min(100, Math.max(0, n))
}

/** Owner's share of revenue, in percent (0–100). */
export function ownerRevenuePct(c: ConsignmentPcts): number {
  return pct(c.owner_percentage) ?? DEFAULT_OWNER_PCT
}

/** Owner's share of expenses, in percent (0–100). Falls back to the revenue split. */
export function ownerExpensePct(c: ConsignmentPcts): number {
  return pct(c.owner_expense_percentage) ?? ownerRevenuePct(c)
}

/** True when the expense split was set explicitly (differs from "same as revenue"). */
export function hasCustomExpensePct(c: ConsignmentPcts): boolean {
  return pct(c.owner_expense_percentage) != null
}

export interface ExpenseLike {
  amount: number | string | null
  owner_expense_percentage?: number | string | null
}

/** Owner's share (%) of one expense: its own override, else the contract's expense %. */
export function expenseOwnerPct(e: Pick<ExpenseLike, 'owner_expense_percentage'>, c: ConsignmentPcts): number {
  return pct(e.owner_expense_percentage) ?? ownerExpensePct(c)
}

/** Owner's portion ($) of one expense on a consigned car. */
export function ownerExpenseAmount(e: ExpenseLike, c: ConsignmentPcts): number {
  return (Number(e.amount) || 0) * (expenseOwnerPct(e, c) / 100)
}

export interface SplitResult {
  ownerRevenue: number
  ownerExpenses: number
  /** ownerRevenue − ownerExpenses (negative = owner owes) */
  ownerShare: number
  epureRevenue: number
  epureExpenses: number
  /** epureRevenue − epureExpenses */
  epureShare: number
}

/**
 * @param ownerExpensesOverride the owner's $ portion of `expenses` when it was
 *   summed per expense (some expenses carry their own %). Omit to apply the
 *   contract's general expense % to the whole amount.
 */
export function splitConsignment(revenue: number, expenses: number, c: ConsignmentPcts, ownerExpensesOverride?: number): SplitResult {
  const rp = ownerRevenuePct(c) / 100
  const ownerRevenue = revenue * rp
  const ownerExpenses = ownerExpensesOverride ?? expenses * (ownerExpensePct(c) / 100)
  const epureRevenue = revenue - ownerRevenue
  const epureExpenses = expenses - ownerExpenses
  return {
    ownerRevenue,
    ownerExpenses,
    ownerShare: ownerRevenue - ownerExpenses,
    epureRevenue,
    epureExpenses,
    epureShare: epureRevenue - epureExpenses,
  }
}
