// lib/pricing/tax-input.ts
//
// Checks a tax typed in Settings > Taxes and turns it into a tax_settings row.
// The percent is typed as a number like 6 or 1.5 and stored as a decimal.

import { TAX_CALC_TYPES, TAX_SCOPES, type TaxCalcType, type TaxScope } from '@/lib/pricing/taxes'

export interface TaxFormInput {
  name: string
  calc_type: string
  /** Percent (6 = 6%) for 'percent'; dollars for 'per_day' and 'flat'. */
  value: number
  max_days?: number | null
  applies_to?: string
  charge_on_bookings: boolean
}

export interface TaxRow {
  name: string
  calc_type: TaxCalcType
  rate: number
  amount: number | null
  max_days: number | null
  applies_to: TaxScope
  charge_on_bookings: boolean
}

export type TaxInputResult = { ok: true; row: TaxRow } | { ok: false; error: string }

export function validateTaxInput(input: TaxFormInput): TaxInputResult {
  const name = (input.name ?? '').trim()
  if (!name || name.length > 100) return { ok: false, error: 'Name is required (max 100 characters).' }
  if (!TAX_CALC_TYPES.includes(input.calc_type as TaxCalcType)) return { ok: false, error: 'Invalid tax type.' }
  const calc = input.calc_type as TaxCalcType
  const value = Number(input.value)
  if (!Number.isFinite(value) || value <= 0) return { ok: false, error: 'Enter an amount greater than 0.' }

  if (calc === 'percent') {
    if (value > 100) return { ok: false, error: 'The percentage must be 100 or less.' }
    const scope = (input.applies_to ?? 'all') as TaxScope
    if (!TAX_SCOPES.includes(scope)) return { ok: false, error: 'Invalid "applies to" choice.' }
    return {
      ok: true,
      row: {
        name,
        calc_type: calc,
        rate: Math.round((value / 100) * 1e6) / 1e6,
        amount: null,
        max_days: null,
        applies_to: scope,
        charge_on_bookings: !!input.charge_on_bookings,
      },
    }
  }

  if (value > 100000) return { ok: false, error: 'The amount is too large.' }
  let maxDays: number | null = null
  if (calc === 'per_day' && input.max_days != null && String(input.max_days) !== '') {
    const md = Number(input.max_days)
    if (!Number.isInteger(md) || md <= 0 || md > 3650) return { ok: false, error: 'Max days must be a whole number greater than 0.' }
    maxDays = md
  }
  return {
    ok: true,
    row: {
      name,
      calc_type: calc,
      rate: 0,
      amount: Math.round(value * 100) / 100,
      max_days: maxDays,
      // Fixed fees are charged once per rental (or per day), not on a part of the price
      applies_to: 'all',
      charge_on_bookings: !!input.charge_on_bookings,
    },
  }
}
