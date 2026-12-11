// lib/booking/taxes.ts
//
// Loads the taxes a tenant charges on bookings (Settings > Taxes). Rows that
// are only used for the tax estimate in Finance (charge_on_bookings = false)
// are not charged.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { BookingTax } from '@/lib/pricing/taxes'

export const BOOKING_TAX_COLUMNS = 'id, name, calc_type, rate, amount, max_days, applies_to'

export async function loadBookingTaxes(supabase: SupabaseClient, tenantId: string): Promise<BookingTax[]> {
  const { data, error } = await supabase
    .from('tax_settings')
    .select(BOOKING_TAX_COLUMNS)
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .eq('charge_on_bookings', true)
    .order('created_at')
  if (error) throw new Error(`taxes lookup failed: ${error.message}`)
  return (data ?? []) as BookingTax[]
}
