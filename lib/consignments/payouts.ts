// lib/consignments/payouts.ts
//
// Pure payout math for consignments. Groups cars by owner and computes each
// owner's share of COMPLETED revenue minus their share of the car's expenses
// (see lib/consignments/split.ts). Active rentals are reported separately as
// "in progress", never in the payout.

import type { Consignment, ConsignmentOwner, Reservation, Transaction } from '@/lib/supabase/types'
import { isEarned, revenueBucket, overlapsRange } from '@/lib/finance/revenue'
import { isOperatingExpense } from '@/lib/expenses/recurring'
import { ownerExpenseAmount, ownerExpensePct, ownerRevenuePct, splitConsignment } from '@/lib/consignments/split'

const WIDE_FROM = '0001-01-01'
const WIDE_TO = '9999-12-31'

export interface CarPayout {
  consignment: Consignment
  /** Owner's share of revenue (%) */
  ownerPct: number
  /** Owner's share of expenses (%) — equals ownerPct unless set separately */
  ownerExpensePct: number
  earnedGross: number
  activeGross: number
  expenses: number
  /** earnedGross − expenses (can be negative) */
  net: number
  /** Owner's portion of the expenses */
  ownerExpenses: number
  /** Owner's revenue cut minus their expense cut; negative = owner owes */
  ownerShare: number
  epureShare: number
  activeOwnerShare: number
}

export interface OwnerGroup {
  owner: ConsignmentOwner
  cars: CarPayout[]
  totalEarnedGross: number
  totalExpenses: number
  totalOwnerExpenses: number
  totalOwnerShare: number
  totalEpureShare: number
  totalActiveOwnerShare: number
}

export interface PayoutInput {
  owners: readonly ConsignmentOwner[]
  consignments: readonly Consignment[]
  reservations: readonly Reservation[]
  expenses: readonly Transaction[]
  from?: string
  to?: string
}

const num = (v: unknown): number => Number(v) || 0

export function computeCarPayout(
  consignment: Consignment,
  reservations: readonly Reservation[],
  expenses: readonly Transaction[],
  from: string,
  to: string
): CarPayout {
  // Supabase returns `numeric` as a string; coerce to a real number (preserve 0).
  const ownerPct = ownerRevenuePct(consignment)
  const expPct = ownerExpensePct(consignment)
  const carId = consignment.car_id

  const forCar = reservations.filter(
    (r) => r.car_id === carId && revenueBucket(r.status) !== 'excluded' && overlapsRange(r, from, to)
  )
  const earnedGross = forCar
    .filter(isEarned)
    .reduce((s, r) => s + num(r.total_amount), 0)
  const activeGross = forCar
    .filter((r) => revenueBucket(r.status) === 'active')
    .reduce((s, r) => s + num(r.total_amount), 0)

  const carTx = expenses.filter((e) => {
    if (e.car_id !== carId || !isOperatingExpense(e)) return false
    const d = e.transaction_date ?? ''
    return d >= from && d <= to
  })
  const carExpenses = carTx.reduce((s, e) => s + num(e.amount), 0)
  // Each expense uses its own owner % when set, else the contract's expense %.
  const ownerExpenses = carTx.reduce((s, e) => s + ownerExpenseAmount(e, consignment), 0)

  const split = splitConsignment(earnedGross, carExpenses, consignment, ownerExpenses)
  return {
    consignment,
    ownerPct,
    ownerExpensePct: expPct,
    earnedGross,
    activeGross,
    expenses: carExpenses,
    net: earnedGross - carExpenses,
    ownerExpenses: split.ownerExpenses,
    ownerShare: split.ownerShare,
    epureShare: split.epureShare,
    activeOwnerShare: (activeGross * ownerPct) / 100,
  }
}

export function groupOwnerPayouts(input: PayoutInput): OwnerGroup[] {
  const from = input.from && input.from.length ? input.from : WIDE_FROM
  const to = input.to && input.to.length ? input.to : WIDE_TO

  const byOwner = new Map<string, Consignment[]>()
  for (const c of input.consignments) {
    if (!c.owner_id) continue
    const list = byOwner.get(c.owner_id) ?? []
    list.push(c)
    byOwner.set(c.owner_id, list)
  }

  return input.owners.map((owner) => {
    const cars = (byOwner.get(owner.id) ?? []).map((c) =>
      computeCarPayout(c, input.reservations, input.expenses, from, to)
    )
    return {
      owner,
      cars,
      totalEarnedGross: cars.reduce((s, c) => s + c.earnedGross, 0),
      totalExpenses: cars.reduce((s, c) => s + c.expenses, 0),
      totalOwnerExpenses: cars.reduce((s, c) => s + c.ownerExpenses, 0),
      totalOwnerShare: cars.reduce((s, c) => s + c.ownerShare, 0),
      totalEpureShare: cars.reduce((s, c) => s + c.epureShare, 0),
      totalActiveOwnerShare: cars.reduce((s, c) => s + c.activeOwnerShare, 0),
    }
  })
}
