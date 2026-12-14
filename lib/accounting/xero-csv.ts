// CSV in the column order Xero's bank statement import reads:
// Date, Amount, Payee, Description, Reference. Money in is positive, money out
// negative, plain numbers with no currency sign. Xero asks for the date in the
// organisation's own format, so the caller picks it.

export type XeroDateFormat = 'MDY' | 'DMY'

export interface XeroBookingInput {
  pickup_date: string | null
  total_amount: number | null
  customer_name: string | null
  booking_code?: string | null
  carName?: string | null
}

export interface XeroExpenseInput {
  transaction_date: string | null
  amount: number | null
  category: string | null
  description: string | null
  carName?: string | null
}

export const XERO_HEADER = ['Date', 'Amount', 'Payee', 'Description', 'Reference']

/** '2026-12-14' → '12/14/2026' (MDY) or '14/12/2026' (DMY). Returns '' for anything else. */
export function xeroDate(iso: string | null | undefined, format: XeroDateFormat): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  if (!m) return ''
  const [, y, mo, d] = m
  return format === 'MDY' ? `${mo}/${d}/${y}` : `${d}/${mo}/${y}`
}

function money(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2)
}

function clip(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}

function cell(v: string): string {
  // Quote every cell; a leading = + - @ would be read as a formula by
  // spreadsheet apps, so prefix those with an apostrophe.
  const safe = /^[=+\-@]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : v
  return `"${safe.replace(/"/g, '""')}"`
}

/** Rows sorted by date, bookings as money in and expenses as money out. Rows with no date or a zero amount are left out. */
export function buildXeroRows(
  bookings: XeroBookingInput[],
  expenses: XeroExpenseInput[],
  format: XeroDateFormat,
): string[][] {
  const rows: { sort: string; row: string[] }[] = []

  for (const b of bookings) {
    const amount = Number(b.total_amount ?? 0)
    const date = xeroDate(b.pickup_date, format)
    if (!date || !amount) continue
    const desc = ['Rental', b.carName].filter(Boolean).join(' — ')
    rows.push({
      sort: b.pickup_date as string,
      row: [date, money(Math.abs(amount)), clip(b.customer_name ?? '', 255), clip(desc, 255), clip(b.booking_code ?? '', 255)],
    })
  }

  for (const e of expenses) {
    const amount = Number(e.amount ?? 0)
    const date = xeroDate(e.transaction_date, format)
    if (!date || !amount) continue
    const desc = [e.category, e.description, e.carName].filter(Boolean).join(' — ')
    rows.push({
      sort: e.transaction_date as string,
      row: [date, money(-Math.abs(amount)), '', clip(desc || 'Expense', 255), ''],
    })
  }

  return rows.sort((a, b) => a.sort.localeCompare(b.sort)).map((r) => r.row)
}

export function toXeroCsv(rows: string[][]): string {
  return [XERO_HEADER, ...rows].map((r) => r.map(cell).join(',')).join('\n')
}
