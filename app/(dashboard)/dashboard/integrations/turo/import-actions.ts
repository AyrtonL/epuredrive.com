'use server'

import { revalidatePath } from 'next/cache'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import type { createClient } from '@/lib/supabase/server'
import { generateBookingCode } from '@/lib/booking-code'
import { getEffectivePlan, PLAN_ACCESS_COLUMNS } from '@/lib/plan/effective-plan'
import { vehicleLimit } from '@/lib/plan/vehicle-limits'
import {
  parseTuroCsv,
  matchCar,
  splitMakeModel,
  vehicleKey,
  TuroCsvError,
  type MatchableCar,
  type TuroTrip,
} from '@/lib/turo/csv-import'

export interface TuroImportResult {
  error: string | null
  imported: number
  alreadyThere: number
  /** Cancelled trips that earned nothing: left out. */
  cancelledSkipped: number
  unreadable: number
  carsCreated: number
  /** Cars not added because the plan's vehicle limit was reached. */
  carsOverLimit: number
  /** Imported trips that are not linked to a car in the fleet. */
  withoutCar: number
}

type Supabase = Awaited<ReturnType<typeof createClient>>

const EMPTY: Omit<TuroImportResult, 'error'> = {
  imported: 0,
  alreadyThere: 0,
  cancelledSkipped: 0,
  unreadable: 0,
  carsCreated: 0,
  carsOverLimit: 0,
  withoutCar: 0,
}

const MAX_TRIPS = 5000

/** Turo reservation ids already saved for this account (from the email sync or an earlier import). */
async function existingTuroIds(
  supabase: Supabase,
  tenantId: string,
): Promise<Set<string>> {
  const ids = new Set<string>()
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('reservations')
      .select('notes')
      .eq('tenant_id', tenantId)
      .like('notes', '%Turo-Res #%')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    for (const r of data ?? []) {
      for (const m of String(r.notes ?? '').matchAll(/Turo-Res #(\S+)/g)) ids.add(m[1])
    }
    if (!data || data.length < PAGE) break
  }
  return ids
}

/**
 * Imports trips from Turo's earnings CSV as reservations (source "turo").
 * Trips already saved (same Turo reservation id) are left as they are, so the
 * file can be imported again safely. With `addMissingCars`, Turo cars that are
 * not in the fleet are added, hidden from the booking site (status
 * "maintenance") until the operator sets a price and lists them.
 */
export async function importTuroCsv(csv: string, addMissingCars: boolean): Promise<TuroImportResult> {
  const { supabase, tenantId } = await requireTenantId()

  let trips: TuroTrip[]
  let unreadable = 0
  try {
    const parsed = parseTuroCsv(csv)
    trips = parsed.trips
    unreadable = parsed.skipped.length
  } catch (e) {
    const msg = e instanceof TuroCsvError ? e.message : 'The file could not be read.'
    return { error: msg, ...EMPTY }
  }
  if (trips.length > MAX_TRIPS) {
    return { error: `The file has ${trips.length} trips. Import up to ${MAX_TRIPS} at a time (pick a shorter date range on Turo).`, ...EMPTY }
  }

  const result: TuroImportResult = { error: null, ...EMPTY, unreadable }

  // Cancelled trips that earned nothing add only noise to the calendar and reports.
  const kept = trips.filter((t) => {
    if (t.status === 'cancelled' && !(t.earnings && t.earnings > 0)) {
      result.cancelledSkipped++
      return false
    }
    return true
  })

  let known: Set<string>
  try {
    known = await existingTuroIds(supabase, tenantId)
  } catch (e) {
    return { ...result, error: 'Could not check your existing bookings. Nothing was imported. Try again.' }
  }
  const fresh = kept.filter((t) => {
    if (known.has(t.reservationId)) {
      result.alreadyThere++
      return false
    }
    return true
  })
  if (fresh.length === 0) {
    revalidatePath('/dashboard/bookings')
    return result
  }

  const { data: carRows, error: carsError } = await supabase
    .from('cars')
    .select('id, make, model, model_full, year, plate, vin, turo_vehicle_id')
    .eq('tenant_id', tenantId)
    // Never match trips to the sample car new accounts start with.
    .eq('is_sample', false)
  if (carsError) return { ...result, error: 'Could not read your fleet. Nothing was imported. Try again.' }
  const cars = (carRows ?? []) as MatchableCar[]

  const carFor = new Map<string, number | null>()
  for (const t of fresh) {
    const key = vehicleKey(t)
    if (!carFor.has(key)) carFor.set(key, matchCar(t, cars))
  }

  if (addMissingCars) {
    const missing = Array.from(carFor.entries()).filter(([, id]) => id == null).map(([key]) => key)
    if (missing.length) {
      const { data: tenant } = await supabase.from('tenants').select(PLAN_ACCESS_COLUMNS).eq('id', tenantId).single()
      const limit = vehicleLimit(getEffectivePlan(tenant))
      let room = Number.isFinite(limit) ? Math.max(0, limit - cars.length) : missing.length
      for (const key of missing) {
        const sample = fresh.find((t) => vehicleKey(t) === key)!
        if (!sample.vehicle) continue
        if (room <= 0) {
          result.carsOverLimit++
          continue
        }
        const { make, model, year } = splitMakeModel(sample.vehicle)
        const { data: created, error } = await supabase
          .from('cars')
          .insert({
            tenant_id: tenantId,
            make,
            model,
            year,
            plate: sample.plate,
            vin: sample.vin,
            turo_vehicle_id: sample.vehicleId,
            // Hidden from the booking site until the operator sets a price and lists it.
            status: 'maintenance',
            notes: 'Added from a Turo trip import. Set a daily rate and switch it to Active to list it on your booking site.',
          })
          .select('id')
          .single()
        if (error || !created) continue
        carFor.set(key, created.id)
        room--
        result.carsCreated++
      }
    }
  }

  const rows = fresh.map((t) => {
    const carId = carFor.get(vehicleKey(t)) ?? null
    if (carId == null) result.withoutCar++
    const ref = `Turo CSV import Turo-Res #${t.reservationId}`
    return {
      tenant_id: tenantId,
      car_id: carId,
      customer_name: t.guest,
      pickup_date: t.pickupDate,
      return_date: t.returnDate,
      ...(t.pickupTime ? { pickup_time: t.pickupTime } : {}),
      ...(t.returnTime ? { return_time: t.returnTime } : {}),
      // Set explicitly: the column default is one operator's own location.
      pickup_location: t.pickupLocation,
      return_location: t.returnLocation,
      total_amount: t.earnings,
      status: t.status,
      source: 'turo',
      notes: carId ? ref : `${ref} [vehicle: ${t.vehicle || 'unknown'}]`,
      booking_code: generateBookingCode(),
    }
  })

  const BATCH = 200
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH)
    const { error } = await supabase.from('reservations').insert(chunk)
    if (error) {
      revalidatePath('/dashboard/bookings')
      return {
        ...result,
        error: `Stopped after ${result.imported} trips: ${error.message}. Import the file again to add the rest; trips already saved are skipped.`,
      }
    }
    result.imported += chunk.length
  }

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/bookings')
  revalidatePath('/dashboard/fleet')
  return result
}
