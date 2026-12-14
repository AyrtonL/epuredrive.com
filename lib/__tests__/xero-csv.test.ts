import { buildXeroRows, toXeroCsv, xeroDate } from '../accounting/xero-csv'

describe('xeroDate', () => {
  it('formats US and day-first dates', () => {
    expect(xeroDate('2026-12-04', 'MDY')).toBe('12/04/2026')
    expect(xeroDate('2026-12-04T10:00:00Z', 'DMY')).toBe('04/12/2026')
    expect(xeroDate(null, 'MDY')).toBe('')
  })
})

describe('buildXeroRows', () => {
  const bookings = [
    { pickup_date: '2026-12-05', total_amount: 450, customer_name: 'Ana Ruiz', booking_code: 'EP-123', carName: 'Audi A3' },
    { pickup_date: null, total_amount: 100, customer_name: 'No date' },
    { pickup_date: '2026-12-06', total_amount: 0, customer_name: 'Zero' },
  ]
  const expenses = [{ transaction_date: '2026-12-01', amount: 80.5, category: 'Cleaning', description: 'Detail', carName: 'Audi A3' }]

  it('puts money in as positive, money out as negative, sorted by date', () => {
    expect(buildXeroRows(bookings, expenses, 'MDY')).toEqual([
      ['12/01/2026', '-80.50', '', 'Cleaning — Detail — Audi A3', ''],
      ['12/05/2026', '450.00', 'Ana Ruiz', 'Rental — Audi A3', 'EP-123'],
    ])
  })

  it('quotes cells and defuses formula-like text', () => {
    const csv = toXeroCsv([['12/05/2026', '1.00', '=SUM(A1)', 'say "hi"', '']])
    expect(csv.split('\n')[0]).toBe('"Date","Amount","Payee","Description","Reference"')
    expect(csv.split('\n')[1]).toBe('"12/05/2026","1.00","\'=SUM(A1)","say ""hi""",""')
  })
})
