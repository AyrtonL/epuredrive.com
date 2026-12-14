// lib/turo/csv-import.ts
// Reads the CSV that Turo's Earnings page exports ("Export to CSV") and turns
// each trip into a reservation row. Pure (no DB) so the browser can preview a
// file and the server action can re-read the same file the same way.
//
// Turo does not publish the export's column list, so columns are found by
// name, case-insensitive, with a few known spellings each. A file without a
// reservation id, trip start and trip end column is rejected as "not a Turo
// earnings export".

export type TuroTripStatus = 'confirmed' | 'active' | 'completed' | 'cancelled'

export interface TuroTrip {
  reservationId: string
  guest: string
  vehicle: string
  /** Turo's own vehicle id, when the file has that column. */
  vehicleId: string | null
  /** License plate, from a "Plate" column or from "(ABC123)" at the end of the vehicle name. */
  plate: string | null
  vin: string | null
  pickupDate: string // YYYY-MM-DD
  pickupTime: string | null // HH:MM, 24h
  returnDate: string
  returnTime: string | null
  status: TuroTripStatus
  /** What the host earned on the trip (Turo's "Total earnings"). */
  earnings: number | null
  pickupLocation: string | null
  returnLocation: string | null
}

export interface TuroCsvResult {
  trips: TuroTrip[]
  /** Rows that could not be read, with the 1-based line number and why. */
  skipped: { line: number; reason: string }[]
}

export class TuroCsvError extends Error {}

// ── CSV ─────────────────────────────────────────────────────────────────────

/** RFC 4180 CSV: quoted fields, "" escapes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text // strip BOM

  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += c
      }
      continue
    }
    if (c === '"') inQuotes = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''))
}

// ── Columns ─────────────────────────────────────────────────────────────────

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const COLUMNS = {
  reservationId: ['reservation id', 'reservation', 'trip id', 'reservation number'],
  guest: ['guest', 'guest name', 'renter', 'renter name'],
  vehicle: ['vehicle', 'vehicle name', 'car'],
  vehicleId: ['vehicle id', 'car id'],
  plate: ['license plate', 'plate', 'license plate number'],
  vin: ['vin'],
  tripStart: ['trip start', 'trip start date', 'start', 'start date', 'trip start time'],
  tripEnd: ['trip end', 'trip end date', 'end', 'end date', 'trip end time'],
  status: ['trip status', 'status'],
  earnings: ['total earnings', 'earnings', 'host earnings', 'total host earnings', 'payout'],
  pickupLocation: ['pickup location', 'pick up location', 'delivery location', 'location'],
  returnLocation: ['return location', 'drop off location', 'dropoff location'],
} as const

type ColumnKey = keyof typeof COLUMNS

function findColumns(header: string[]): Partial<Record<ColumnKey, number>> {
  const normalized = header.map(norm)
  const out: Partial<Record<ColumnKey, number>> = {}
  for (const key of Object.keys(COLUMNS) as ColumnKey[]) {
    for (const name of COLUMNS[key]) {
      const idx = normalized.indexOf(name)
      if (idx !== -1) {
        out[key] = idx
        break
      }
    }
  }
  // "Vehicle name" can be the host's nickname when a "Vehicle" column also exists:
  // prefer "Vehicle" (make, model, year) for matching cars.
  return out
}

// ── Values ──────────────────────────────────────────────────────────────────

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
}

const pad = (n: number) => String(n).padStart(2, '0')

function to24h(h: number, m: number, ampm?: string): string | null {
  let hour = h
  if (ampm) {
    const a = ampm.toLowerCase()
    if (hour < 1 || hour > 12) return null
    if (a.startsWith('p') && hour !== 12) hour += 12
    if (a.startsWith('a') && hour === 12) hour = 0
  }
  if (hour > 23 || m > 59) return null
  return `${pad(hour)}:${pad(m)}`
}

function validDate(y: number, mo: number, d: number): string | null {
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCMonth() !== mo - 1) return null
  return `${y}-${pad(mo)}-${pad(d)}`
}

/**
 * Reads the trip date and time exactly as written (Turo writes the car's local
 * time), never converting time zones. Accepts "2026-03-01 10:00 AM",
 * "2026-03-01T10:00:00", "3/1/2026 10:00 AM", "3/1/26 22:00" and "Mar 1, 2026 10:00 AM".
 */
export function parseTuroDateTime(raw: string): { date: string; time: string | null } | null {
  const s = raw.trim()
  if (!s) return null
  const timeRe = /(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([ap]\.?m\.?)?/i

  let date: string | null = null
  let rest = ''

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(.*)$/)
  if (m) {
    date = validDate(+m[1], +m[2], +m[3])
    rest = m[4]
  } else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(.*)$/))) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    date = validDate(y, +m[1], +m[2])
    rest = m[4]
  } else if ((m = s.match(/^(?:[a-z]+,?\s+)?([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})(.*)$/i))) {
    const mo = MONTHS[m[1].slice(0, 4).toLowerCase()] ?? MONTHS[m[1].slice(0, 3).toLowerCase()]
    date = mo ? validDate(+m[3], mo, +m[2]) : null
    rest = m[4]
  }
  if (!date) return null

  const t = rest.replace(/^T/, ' ').match(timeRe)
  const time = t ? to24h(+t[1], +t[2], t[3]?.replace(/\./g, '')) : null
  return { date, time }
}

/** "$1,234.56" -> 1234.56, "(12.50)" / "-$12.50" -> -12.5, "" -> null. */
export function parseMoney(raw: string | undefined): number | null {
  if (raw == null) return null
  const s = raw.trim()
  if (!s || s === '-' || s === '—') return null
  const negative = /^\(.*\)$/.test(s) || /^-/.test(s) || /^\$?\s*-/.test(s)
  const digits = s.replace(/[^0-9.]/g, '')
  if (!digits || isNaN(Number(digits))) return null
  const n = Math.round(Number(digits) * 100) / 100
  return negative ? -n : n
}

export function mapTuroStatus(raw: string | undefined, returnDate: string, today: string): TuroTripStatus {
  const s = (raw ?? '').toLowerCase()
  if (s.includes('cancel')) return 'cancelled'
  if (s.includes('complete') || s.includes('ended') || s.includes('finished')) return 'completed'
  if (s.includes('progress') || s.includes('active') || s.includes('started')) return 'active'
  if (s.includes('book') || s.includes('upcoming') || s.includes('confirm') || s.includes('accepted')) {
    return returnDate < today ? 'completed' : 'confirmed'
  }
  return returnDate < today ? 'completed' : 'confirmed'
}

/** "Toyota Corolla 2020 (ABC1234)" -> { name: "Toyota Corolla 2020", plate: "ABC1234" } */
export function splitVehicle(raw: string): { name: string; plate: string | null } {
  const s = raw.trim().replace(/\s+/g, ' ')
  const m = s.match(/^(.*?)\s*[([]\s*([^)\]]+?)\s*[)\]]\s*$/)
  if (m && m[1]) {
    const inner = m[2]
    // A plate is short and has no spaces beyond state prefix ("FL ABC123").
    const looksLikePlate = /^[A-Z]{2}\s?[A-Z0-9-]{2,8}$|^[A-Z0-9-]{2,8}$/i.test(inner)
    return { name: m[1].trim(), plate: looksLikePlate ? inner.replace(/^[A-Z]{2}\s(?=\S)/i, '').toUpperCase() : null }
  }
  return { name: s, plate: null }
}

/** "Toyota Corolla 2020" / "2020 Toyota Corolla LE" -> { make, model, year } */
export function splitMakeModel(name: string): { make: string; model: string; year: number | null } {
  const yearMatch = name.match(/\b(19[89]\d|20\d{2})\b/)
  const year = yearMatch ? +yearMatch[1] : null
  const words = name.replace(/\b(19[89]\d|20\d{2})\b/, ' ').trim().split(/\s+/).filter(Boolean)
  const make = words[0] ?? 'Car'
  const model = words.slice(1).join(' ') || make
  return { make, model, year }
}

// ── Main ────────────────────────────────────────────────────────────────────

export function parseTuroCsv(text: string, today = new Date().toISOString().slice(0, 10)): TuroCsvResult {
  const rows = parseCsv(text)
  if (rows.length === 0) throw new TuroCsvError('The file is empty.')

  // The header is the first row that has the reservation id and trip dates (Turo
  // may put a title line above it).
  let headerIdx = -1
  let cols: Partial<Record<ColumnKey, number>> = {}
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const c = findColumns(rows[i])
    if (c.reservationId != null && c.tripStart != null && c.tripEnd != null) {
      headerIdx = i
      cols = c
      break
    }
  }
  if (headerIdx === -1) {
    throw new TuroCsvError(
      'This does not look like a Turo earnings export. It needs Reservation ID, Trip start and Trip end columns.',
    )
  }

  const get = (row: string[], key: ColumnKey) => (cols[key] != null ? (row[cols[key]!] ?? '').trim() : '')
  const trips: TuroTrip[] = []
  const skipped: { line: number; reason: string }[] = []
  const seen = new Set<string>()

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i]
    const line = i + 1
    const reservationId = get(row, 'reservationId').replace(/^#/, '')
    if (!reservationId) {
      // Totals/summary lines at the bottom have no reservation id.
      continue
    }
    if (seen.has(reservationId)) continue
    const start = parseTuroDateTime(get(row, 'tripStart'))
    const end = parseTuroDateTime(get(row, 'tripEnd'))
    if (!start || !end) {
      skipped.push({ line, reason: 'Trip start or end date could not be read.' })
      continue
    }
    if (end.date < start.date) {
      skipped.push({ line, reason: 'Trip ends before it starts.' })
      continue
    }
    seen.add(reservationId)

    const vehicleRaw = get(row, 'vehicle')
    const { name: vehicle, plate: plateFromName } = splitVehicle(vehicleRaw)
    const plateCol = get(row, 'plate')

    trips.push({
      reservationId,
      guest: get(row, 'guest') || 'Turo guest',
      vehicle,
      vehicleId: get(row, 'vehicleId') || null,
      plate: (plateCol || plateFromName || '').toUpperCase() || null,
      vin: get(row, 'vin').toUpperCase() || null,
      pickupDate: start.date,
      pickupTime: start.time,
      returnDate: end.date,
      returnTime: end.time,
      status: mapTuroStatus(get(row, 'status'), end.date, today),
      earnings: parseMoney(get(row, 'earnings')),
      pickupLocation: get(row, 'pickupLocation') || null,
      returnLocation: get(row, 'returnLocation') || null,
    })
  }

  return { trips, skipped }
}

// ── Car matching ────────────────────────────────────────────────────────────

export interface MatchableCar {
  id: number
  make: string | null
  model: string | null
  model_full?: string | null
  year?: number | null
  plate?: string | null
  vin?: string | null
  turo_vehicle_id?: string | null
}

const clean = (s: string | null | undefined) => (s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Turo vehicle id, then VIN, then plate, then make/model/year (same rule as the email sync). */
export function matchCar(trip: Pick<TuroTrip, 'vehicle' | 'vehicleId' | 'plate' | 'vin'>, cars: MatchableCar[]): number | null {
  if (trip.vehicleId) {
    const c = cars.find((c) => c.turo_vehicle_id && c.turo_vehicle_id === trip.vehicleId)
    if (c) return c.id
  }
  if (trip.vin) {
    const c = cars.find((c) => clean(c.vin) && clean(c.vin) === clean(trip.vin))
    if (c) return c.id
  }
  if (trip.plate) {
    const c = cars.find((c) => clean(c.plate) && clean(c.plate) === clean(trip.plate))
    if (c) return c.id
  }
  if (!trip.vehicle) return null
  const yearMatch = trip.vehicle.match(/\b(\d{4})\b/)
  const year = yearMatch?.[1]
  const nameWithoutYear = trip.vehicle.replace(/\b\d{4}\b/, '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (!nameWithoutYear) return null
  const carName = (c: MatchableCar) => `${c.make ?? ''} ${c.model_full || c.model || ''}`.toLowerCase()
  // Never guess between two cars that both fit: leave the trip without a car instead.
  const exact = cars.filter((c) => carName(c).includes(nameWithoutYear) && (!year || String(c.year) === year))
  if (exact.length === 1) return exact[0].id
  if (exact.length > 1) return null
  const parts = nameWithoutYear.split(' ')
  const yearOk = (c: MatchableCar) => !year || !c.year || String(c.year) === year
  const candidates = cars.filter((c) => parts.every((p) => carName(c).includes(p)) && yearOk(c))
  return candidates.length === 1 ? candidates[0].id : null
}

/** Key that groups trips of the same Turo car, for creating missing cars once. */
export function vehicleKey(trip: Pick<TuroTrip, 'vehicle' | 'vehicleId' | 'plate' | 'vin'>): string {
  return trip.vehicleId || clean(trip.vin) || clean(trip.plate) || trip.vehicle.toLowerCase()
}
