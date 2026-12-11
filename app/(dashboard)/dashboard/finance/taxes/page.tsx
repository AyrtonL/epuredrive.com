import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import PageHeader from '@/components/dashboard/PageHeader'
import TaxesClient from './TaxesClient'
import type { Transaction, TaxSetting, Reservation } from '@/lib/supabase/types'

export default async function TaxesPage() {
  const { supabase, tenantId } = await requireTenantId()

  const [{ data: transactions }, { data: taxSettings }, { data: reservations }, taxCollectedRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('transaction_date', { ascending: false }),
    supabase
      .from('tax_settings')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: true }),
    // Rental income = completed reservations (the app never writes income
    // transactions, so revenue must come from reservations to avoid a $0 bug).
    supabase
      .from('reservations')
      .select('total_amount, status, pickup_date, return_date')
      .eq('tenant_id', tenantId)
      .eq('status', 'completed'),
    // Tax charged on bookings (Settings > Taxes). Kept apart from revenue.
    // Separate query so this report still loads before the tax columns exist.
    supabase
      .from('reservations')
      .select('tax_amount, pickup_date, return_date')
      .eq('tenant_id', tenantId)
      .eq('status', 'completed')
      .gt('tax_amount', 0),
  ])
  const taxCollected = taxCollectedRes.error ? [] : ((taxCollectedRes.data as Reservation[]) ?? [])

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader title="Taxes" description="Tax settings, estimated liability, and monthly breakdown for your business." />
      <TaxesClient
        transactions={(transactions as Transaction[]) ?? []}
        reservations={(reservations as Reservation[]) ?? []}
        taxCollected={taxCollected}
        taxSettings={(taxSettings as TaxSetting[]) ?? []}
        tenantId={tenantId}
      />
    </div>
  )
}
