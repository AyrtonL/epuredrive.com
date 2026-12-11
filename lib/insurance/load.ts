// lib/insurance/load.ts — server-only lookup behind the renter's insurance link.
import type { SupabaseClient } from '@supabase/supabase-js'
import { verifyInsuranceToken } from './renter-insurance'

export const INSURANCE_RESERVATION_COLUMNS =
  'id, tenant_id, car_id, status, customer_name, customer_email, customer_phone, pickup_date, return_date, insurance_provider, insurance_policy_number, insurance_expiration_date'

export interface InsuranceReservation {
  id: string
  tenant_id: string
  car_id: string | null
  status: string | null
  customer_name: string | null
  customer_email: string | null
  customer_phone: string | null
  pickup_date: string | null
  return_date: string | null
  insurance_provider: string | null
  insurance_policy_number: string | null
  insurance_expiration_date: string | null
}

const CLOSED_STATUSES = new Set(['cancelled', 'canceled', 'rejected', 'completed'])

/** Today in Miami, YYYY-MM-DD. */
function today(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
}

/**
 * The booking behind a link, and whether it still accepts insurance details
 * (not cancelled and the car not back yet).
 */
export async function loadInsuranceReservation(
  supabase: SupabaseClient,
  token: string,
): Promise<{ reservation: InsuranceReservation | null; open: boolean }> {
  const id = verifyInsuranceToken(token)
  if (!id) return { reservation: null, open: false }
  const { data } = await supabase.from('reservations').select(INSURANCE_RESERVATION_COLUMNS).eq('id', id).maybeSingle()
  const reservation = data as InsuranceReservation | null
  if (!reservation?.tenant_id) return { reservation: null, open: false }
  const closed =
    CLOSED_STATUSES.has((reservation.status || '').toLowerCase()) ||
    (!!reservation.return_date && reservation.return_date < today())
  return { reservation, open: !closed }
}
