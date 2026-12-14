import {
  parseCsv,
  parseTuroCsv,
  parseTuroDateTime,
  parseMoney,
  splitVehicle,
  splitMakeModel,
  matchCar,
  TuroCsvError,
} from '../turo/csv-import'

const HEADER =
  'Reservation ID,Guest,Vehicle,Vehicle name,Trip start,Trip end,Pickup location,Return location,Trip status,Check-in odometer,Trip price,Total earnings'

describe('parseCsv', () => {
  it('handles quotes, commas and newlines inside fields, CRLF and a BOM', () => {
    const rows = parseCsv('﻿a,b\r\n"x, y","he said ""hi"""\r\n"multi\nline",2\r\n')
    expect(rows).toEqual([
      ['a', 'b'],
      ['x, y', 'he said "hi"'],
      ['multi\nline', '2'],
    ])
  })
})

describe('parseTuroDateTime', () => {
  it('reads the formats Turo and spreadsheets write, without changing the time zone', () => {
    expect(parseTuroDateTime('2026-03-01 10:00 AM')).toEqual({ date: '2026-03-01', time: '10:00' })
    expect(parseTuroDateTime('2026-03-01T22:30:00')).toEqual({ date: '2026-03-01', time: '22:30' })
    expect(parseTuroDateTime('3/1/2026 12:15 PM')).toEqual({ date: '2026-03-01', time: '12:15' })
    expect(parseTuroDateTime('12/31/25 12:00 AM')).toEqual({ date: '2025-12-31', time: '00:00' })
    expect(parseTuroDateTime('Mar 1, 2026 9:05 pm')).toEqual({ date: '2026-03-01', time: '21:05' })
    expect(parseTuroDateTime('Sept 9, 2026')).toEqual({ date: '2026-09-09', time: null })
    expect(parseTuroDateTime('2026-02-30 10:00')).toBeNull()
    expect(parseTuroDateTime('')).toBeNull()
  })
})

describe('parseMoney', () => {
  it('reads dollars, thousands, negatives and blanks', () => {
    expect(parseMoney('$1,234.56')).toBe(1234.56)
    expect(parseMoney('(12.50)')).toBe(-12.5)
    expect(parseMoney('-$3.00')).toBe(-3)
    expect(parseMoney('')).toBeNull()
    expect(parseMoney(undefined)).toBeNull()
  })
})

describe('vehicle names', () => {
  it('takes the plate out of the vehicle name', () => {
    expect(splitVehicle('Toyota Corolla 2020 (ABC1234)')).toEqual({ name: 'Toyota Corolla 2020', plate: 'ABC1234' })
    expect(splitVehicle('Tesla Model 3 2022 (FL QWE12)')).toEqual({ name: 'Tesla Model 3 2022', plate: 'QWE12' })
    expect(splitVehicle('Audi Q3 2018')).toEqual({ name: 'Audi Q3 2018', plate: null })
  })
  it('splits make, model and year in either order', () => {
    expect(splitMakeModel('Toyota Corolla 2020')).toEqual({ make: 'Toyota', model: 'Corolla', year: 2020 })
    expect(splitMakeModel('2021 Tesla Model Y')).toEqual({ make: 'Tesla', model: 'Model Y', year: 2021 })
  })
})

describe('parseTuroCsv', () => {
  const csv = [
    'Earnings export',
    HEADER,
    '61234567,Jane Doe,Toyota Corolla 2020 (ABC1234),Blue Bird,2026-11-01 10:00 AM,2026-11-04 9:00 AM,"Miami, FL","Miami, FL",Completed,12000,$150.00,"$1,120.40"',
    '61234568,John Roe,Tesla Model 3 2022,,11/20/2026 6:00 PM,11/22/2026 6:00 PM,,,Cancelled,,$0.00,$0.00',
    '61234569,Ana Paz,Tesla Model 3 2022,,2027-01-10 10:00 AM,2027-01-12 10:00 AM,,,Booked,,$200.00,$180.00',
    '61234567,Jane Doe,Toyota Corolla 2020 (ABC1234),,2026-11-01 10:00 AM,2026-11-04 9:00 AM,,,Completed,,,$1',
    '61234570,Bad Row,Kia Rio 2019,,not a date,2026-11-04,,,Completed,,,$5',
    ',,,,,,,,Total,,,"$1,300.40"',
  ].join('\n')

  it('reads each trip once, maps statuses and earnings, skips totals and bad rows', () => {
    const { trips, skipped } = parseTuroCsv(csv, '2026-12-14')
    expect(trips.map((t) => t.reservationId)).toEqual(['61234567', '61234568', '61234569'])
    const [a, b, c] = trips
    expect(a).toMatchObject({
      guest: 'Jane Doe',
      vehicle: 'Toyota Corolla 2020',
      plate: 'ABC1234',
      pickupDate: '2026-11-01',
      pickupTime: '10:00',
      returnDate: '2026-11-04',
      returnTime: '09:00',
      status: 'completed',
      earnings: 1120.4,
      pickupLocation: 'Miami, FL',
    })
    expect(b.status).toBe('cancelled')
    expect(c.status).toBe('confirmed')
    expect(skipped).toEqual([{ line: 7, reason: 'Trip start or end date could not be read.' }])
  })

  it('treats a past booked trip as completed', () => {
    const file = [HEADER, '1,G,Kia Rio 2019,,2026-01-01 10:00 AM,2026-01-03 10:00 AM,,,Booked,,,$10'].join('\n')
    expect(parseTuroCsv(file, '2026-12-14').trips[0].status).toBe('completed')
  })

  it('rejects a file that is not a Turo earnings export', () => {
    expect(() => parseTuroCsv('Name,Email\nA,b@c.d')).toThrow(TuroCsvError)
  })
})

describe('matchCar', () => {
  const cars = [
    { id: 1, make: 'Toyota', model: 'Corolla', year: 2020, plate: 'ABC-1234' },
    { id: 2, make: 'Tesla', model: 'Model 3', year: 2022, plate: null },
    { id: 3, make: 'Tesla', model: 'Model 3', year: 2023, plate: null, turo_vehicle_id: '998' },
  ]
  it('matches by Turo id, then plate, then make, model and year', () => {
    expect(matchCar({ vehicle: 'Anything', vehicleId: '998', plate: null, vin: null }, cars)).toBe(3)
    expect(matchCar({ vehicle: 'Toyota Corolla 2019', vehicleId: null, plate: 'ABC1234', vin: null }, cars)).toBe(1)
    expect(matchCar({ vehicle: 'Tesla Model 3 2022', vehicleId: null, plate: null, vin: null }, cars)).toBe(2)
    expect(matchCar({ vehicle: 'Kia Rio 2019', vehicleId: null, plate: null, vin: null }, cars)).toBeNull()
  })
  it('does not guess between two cars of the same model when the year is missing', () => {
    expect(matchCar({ vehicle: 'Tesla Model', vehicleId: null, plate: null, vin: null }, cars)).toBeNull()
  })
})
