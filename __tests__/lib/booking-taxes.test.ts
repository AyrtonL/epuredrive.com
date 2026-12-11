import { computeTaxes, describeTax, parseTaxLines, taxLineLabel, type BookingTax } from '@/lib/pricing/taxes'
import { validateTaxInput } from '@/lib/pricing/tax-input'
import { computeQuote } from '@/lib/booking/quote'

const salesTax: BookingTax = { name: 'Sales tax', calc_type: 'percent', rate: 0.06, amount: null, max_days: null, applies_to: 'all' }
const countyTax: BookingTax = { name: 'County surtax', calc_type: 'percent', rate: 0.01, amount: null, max_days: null, applies_to: 'all' }
const surcharge: BookingTax = { name: 'Rental surcharge', calc_type: 'per_day', rate: 0, amount: 2, max_days: 30, applies_to: 'all' }

describe('computeTaxes', () => {
  const base = { rentalCents: 30000, serviceCents: 5000, extrasCents: 2000, days: 3 }

  it('charges nothing without taxes', () => {
    expect(computeTaxes(base, [])).toEqual({ lines: [], totalCents: 0 })
    expect(computeTaxes(base, null)).toEqual({ lines: [], totalCents: 0 })
  })

  it('applies a percent to the whole booking', () => {
    const r = computeTaxes(base, [salesTax])
    expect(r.totalCents).toBe(2220) // 6% of $370
    expect(r.lines).toEqual([{ name: 'Sales tax', calc_type: 'percent', rate: 0.06, amount: 22.2 }])
  })

  it('limits a percent to one part of the price', () => {
    expect(computeTaxes(base, [{ ...salesTax, applies_to: 'rental' }]).totalCents).toBe(1800)
    expect(computeTaxes(base, [{ ...salesTax, applies_to: 'service' }]).totalCents).toBe(300)
    expect(computeTaxes(base, [{ ...salesTax, applies_to: 'addon' }]).totalCents).toBe(120)
  })

  it('charges per-day fees with a cap and taxes them when the percent covers the whole booking', () => {
    const r = computeTaxes({ ...base, days: 40 }, [salesTax, countyTax, surcharge])
    // surcharge: 30 days x $2 = $60, first in the list
    expect(r.lines[0]).toEqual({ name: 'Rental surcharge', calc_type: 'per_day', rate: null, amount: 60 })
    // 6% and 1% of ($370 + $60)
    expect(r.lines[1].amount).toBe(25.8)
    expect(r.lines[2].amount).toBe(4.3)
    expect(r.totalCents).toBe(6000 + 2580 + 430)
  })

  it('charges a flat fee once', () => {
    const flat: BookingTax = { name: 'Tire fee', calc_type: 'flat', rate: 0, amount: 1.5, max_days: null, applies_to: 'all' }
    expect(computeTaxes(base, [flat]).totalCents).toBe(150)
  })

  it('skips invalid rows', () => {
    const bad: BookingTax = { name: 'Zero', calc_type: 'percent', rate: 0, amount: null, max_days: null, applies_to: 'all' }
    expect(computeTaxes(base, [bad]).totalCents).toBe(0)
  })
})

describe('computeQuote with taxes', () => {
  const input = { dailyRate: 100, days: 3, locationFee: 50, extras: [], surchargeRate: 0.06, taxes: [salesTax] }

  it('adds tax on top of the subtotal', () => {
    const q = computeQuote({ ...input, card: false })
    expect(q.subtotalCents).toBe(35000)
    expect(q.taxCents).toBe(2100)
    expect(q.surchargeCents).toBe(0)
    expect(q.totalCents).toBe(37100)
  })

  it('charges the card fee on the amount including tax', () => {
    const q = computeQuote({ ...input, card: true })
    expect(q.surchargeCents).toBe(Math.round(37100 * 0.06))
    expect(q.totalCents).toBe(37100 + q.surchargeCents)
  })

  it('is unchanged when the company has no taxes', () => {
    const q = computeQuote({ ...input, taxes: undefined, card: true })
    expect(q.taxCents).toBe(0)
    expect(q.totalCents).toBe(35000 + 2100)
  })
})

describe('labels and parsing', () => {
  it('describes taxes', () => {
    expect(describeTax(salesTax)).toBe('6%')
    expect(describeTax(surcharge)).toBe('$2.00/day (max 30 days)')
    expect(describeTax(surcharge, 'es')).toBe('$2.00/día (máx. 30 días)')
    expect(taxLineLabel({ name: 'Sales tax', calc_type: 'percent', rate: 0.065, amount: 1 })).toBe('Sales tax (6.5%)')
  })

  it('parses stored tax lines and drops bad entries', () => {
    const json = JSON.stringify([{ name: 'Sales tax', calc_type: 'percent', rate: 0.06, amount: 21 }, { foo: 1 }])
    expect(parseTaxLines(json)).toEqual([{ name: 'Sales tax', calc_type: 'percent', rate: 0.06, amount: 21 }])
    expect(parseTaxLines('not json')).toEqual([])
    expect(parseTaxLines(null)).toEqual([])
  })
})

describe('validateTaxInput', () => {
  it('stores a percent as a decimal', () => {
    const r = validateTaxInput({ name: ' Sales tax ', calc_type: 'percent', value: 6, applies_to: 'all', charge_on_bookings: true })
    expect(r).toEqual({ ok: true, row: { name: 'Sales tax', calc_type: 'percent', rate: 0.06, amount: null, max_days: null, applies_to: 'all', charge_on_bookings: true } })
  })

  it('stores a fixed fee as an amount', () => {
    const r = validateTaxInput({ name: 'Surcharge', calc_type: 'per_day', value: 2, max_days: 30, charge_on_bookings: true })
    expect(r.ok && r.row).toMatchObject({ calc_type: 'per_day', rate: 0, amount: 2, max_days: 30 })
  })

  it('rejects bad input', () => {
    expect(validateTaxInput({ name: '', calc_type: 'percent', value: 6, charge_on_bookings: true }).ok).toBe(false)
    expect(validateTaxInput({ name: 'X', calc_type: 'percent', value: 150, charge_on_bookings: true }).ok).toBe(false)
    expect(validateTaxInput({ name: 'X', calc_type: 'percent', value: 0, charge_on_bookings: true }).ok).toBe(false)
    expect(validateTaxInput({ name: 'X', calc_type: 'other', value: 5, charge_on_bookings: true }).ok).toBe(false)
    expect(validateTaxInput({ name: 'X', calc_type: 'per_day', value: 2, max_days: -1, charge_on_bookings: true }).ok).toBe(false)
  })
})
