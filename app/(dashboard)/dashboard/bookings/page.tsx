// app/dashboard/bookings/page.tsx
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import PageHeader from '@/components/dashboard/PageHeader'
import StatCard from '@/components/dashboard/StatCard'
import BookingsTable from './BookingsTable'
import type { Reservation, Car, RentalExtra } from '@/lib/supabase/types'
import { fetchConsignedCarIds, sortCarsOwnedFirst } from '@/lib/fleet/ownership'
import { formatMoney } from '@/lib/utils/format'
import { findRenewalsDue } from '@/lib/booking/renewal'
import { todayISO } from '@/lib/finance/revenue'
import { loadBookingTaxes } from '@/lib/booking/taxes'

export default async function BookingsPage(props: { searchParams?: Promise<{ q?: string; new?: string }> }) {
  const searchParams = await props.searchParams;
  const { supabase, tenantId } = await requireTenantId()

  const [{ data: reservations }, { data: cars }, { data: tenant }, { data: extras }, consignedIds] = await Promise.all([
    supabase
      .from('reservations')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('pickup_date', { ascending: false }),
    supabase
      .from('cars')
      .select('id, make, model, model_full, daily_rate, weekly_rate, monthly_rate, miles_per_day, extra_mile_fee, is_external, external_daily_cost')
      .eq('tenant_id', tenantId),
    supabase
      .from('tenants')
      .select('fuel_charge_per_level, card_surcharge_rate')
      .eq('id', tenantId)
      .single(),
    supabase
      .from('rental_extras')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .order('sort_order'),
    fetchConsignedCarIds(supabase, tenantId),
  ])

  const bookingTaxes = await loadBookingTaxes(supabase, tenantId).catch(() => [])

  const rows = (reservations as Reservation[]) ?? []
  const carRows = sortCarsOwnedFirst((cars as Car[]) ?? [], consignedIds)
  const extraRows = (extras as RentalExtra[]) ?? []

  const today = todayISO()
  const renewalsDue = findRenewalsDue(rows, today)

  const confirmed = rows.filter((r) => r.status === 'confirmed').length
  const pending = rows.filter((r) => r.status === 'pending').length
  const totalRevenue = rows
    .filter((r) => r.status === 'completed')
    .reduce((sum, r) => sum + (Number(r.total_amount) || 0), 0)

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title="Bookings" description="All reservations across your fleet." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
        <StatCard label="Total Bookings" value={rows.length} />
        <StatCard label="Confirmed" value={confirmed} />
        <StatCard label="Pending" value={pending} sub={pending > 0 ? 'needs attention' : undefined} />
        <StatCard label="Completed Revenue" value={formatMoney(totalRevenue, { cents: false })} />
      </div>

      <div className="glass border border-white/10 rounded-2xl md:rounded-3xl p-3 sm:p-6 md:p-8">
        <BookingsTable
          key={searchParams?.q ?? ''}
          initialQuery={typeof searchParams?.q === 'string' ? searchParams.q.slice(0, 100) : ''}
          reservations={rows}
          cars={carRows}
          rentalExtras={extraRows}
          chargePerLevel={tenant?.fuel_charge_per_level ?? 20}
          cardSurchargeRate={tenant?.card_surcharge_rate ?? null}
          bookingTaxes={bookingTaxes}
          renewalsDue={renewalsDue}
          today={today}
          startNew={searchParams?.new === '1'}
        />
      </div>
    </div>
  )
}
