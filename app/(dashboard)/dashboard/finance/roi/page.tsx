import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import PageHeader from '@/components/dashboard/PageHeader'
import type { Reservation, Car, CarService, Consignment, Transaction } from '@/lib/supabase/types'
import { carDisplayName } from '@/lib/utils/car-display-name'
import InvestmentTable, { type InvestmentRow } from './InvestmentTable'
import { carRoi } from '@/lib/finance/car-roi'
import { todayISO } from '@/lib/finance/revenue'
import { LOAN_CATEGORIES } from '@/lib/expenses/recurring'
import { sortCarsOwnedFirst } from '@/lib/fleet/ownership'
import { splitConsignment, ownerRevenuePct, ownerExpensePct, ownerExpenseAmount, hasCustomExpensePct } from '@/lib/consignments/split'

function fmt(n: number) {
  const abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return n < 0 ? `-$${abs}` : `$${abs}`
}

export default async function ROIPage() {
  const { supabase, tenantId } = await requireTenantId()

  const [
    { data: reservations },
    { data: cars },
    { data: services },
    { data: consignments },
    { data: transactions },
    { data: financing },
  ] = await Promise.all([
    supabase.from('reservations').select('car_id, total_amount, status').eq('tenant_id', tenantId).eq('status', 'completed'),
    supabase.from('cars').select('id, make, model, model_full, daily_rate').eq('tenant_id', tenantId),
    supabase.from('car_services').select('car_id, cost, transaction_id').eq('tenant_id', tenantId),
    supabase.from('consignments').select('car_id, owner_percentage, owner_expense_percentage, owner_name').eq('tenant_id', tenantId),
    supabase.from('transactions').select('id, amount, category, car_id, owner_expense_percentage').eq('tenant_id', tenantId),
    supabase.from('car_financing').select('*').eq('tenant_id', tenantId),
  ])

  const rows = (reservations as Reservation[]) ?? []
  const carRows = (cars as Car[]) ?? []
  const serviceRows = (services as CarService[]) ?? []
  const consignmentRows = (consignments as Consignment[]) ?? []
  const txRows = (transactions as Transaction[]) ?? []

  const revenueMap: Record<number, number> = {}
  const maintenanceMap: Record<number, number> = {}
  const transactionExpenseMap: Record<number, number> = {}

  rows.forEach((r) => {
    if (r.car_id != null) {
      revenueMap[r.car_id] = (revenueMap[r.car_id] ?? 0) + (Number(r.total_amount) || 0)
    }
  })

  serviceRows.forEach((s) => {
    if (s.car_id != null) {
      maintenanceMap[s.car_id] = (maintenanceMap[s.car_id] ?? 0) + (Number(s.cost) || 0)
    }
  })

  // Each maintenance cost is auto-mirrored into a `transactions` expense by the
  // trg_maintenance_before() DB trigger (linked via car_services.transaction_id).
  // Exclude those mirror rows here so the same cost isn't counted twice — once as
  // maintenance (above) and again as an expense (below).
  const mirroredTxnIds = new Set(
    serviceRows.map((s) => s.transaction_id).filter((id): id is string => id != null)
  )

  // car_services is the single source of truth for maintenance cost. Remaining
  // per-car transactions (manual expenses, not maintenance mirrors) count as
  // "other expenses" — so every distinct expense is deducted exactly once.
  // Loan interest + principal are already in "cash invested" (car_financing),
  // so generated loan rows are left out of operating expenses here.
  const opTx = txRows.filter((t) => !LOAN_CATEGORIES.has(t.category ?? ''))
  opTx.forEach((t) => {
    if (t.car_id != null && !mirroredTxnIds.has(String(t.id))) {
      transactionExpenseMap[t.car_id] = (transactionExpenseMap[t.car_id] ?? 0) + (Number(t.amount) || 0)
    }
  })

  const consignedIds = new Set(consignmentRows.map((con) => con.car_id).filter((id): id is number => id != null))
  const netOf = (id: number) => (revenueMap[id] ?? 0) - (maintenanceMap[id] ?? 0) - (transactionExpenseMap[id] ?? 0)
  const sorted = sortCarsOwnedFirst(carRows, consignedIds, (a, b) => netOf(b.id) - netOf(a.id))

  // Fleet-wide totals
  const fleetGross = Object.values(revenueMap).reduce((s, v) => s + v, 0)
  const fleetMaint = Object.values(maintenanceMap).reduce((s, v) => s + v, 0)
  // Owner payout on a consigned car = owner's revenue cut minus owner's share
  // of that car's expenses (maintenance + other). Negative = owner owes éPure.
  const consignmentByCar = new Map(consignmentRows.map((con) => [con.car_id, con]))
  // Owner's $ share of expenses is summed per expense so a per-expense owner %
  // (e.g. title transfer) wins over the contract's general expense %. Maintenance
  // mirrored into transactions is counted through its mirror row; any service
  // with no mirror uses the contract %.
  const ownerExpensesOf = (id: number): number => {
    const consignment = consignmentByCar.get(id)
    if (!consignment) return 0
    const fromTx = opTx.filter((t) => t.car_id === id).reduce((s, t) => s + ownerExpenseAmount(t, consignment), 0)
    const unmirroredSvc = serviceRows
      .filter((sv) => sv.car_id === id && sv.transaction_id == null)
      .reduce((s, sv) => s + (Number(sv.cost) || 0), 0)
    return fromTx + unmirroredSvc * (ownerExpensePct(consignment) / 100)
  }
  const ownerPayoutOf = (id: number): number => {
    const consignment = consignmentByCar.get(id)
    if (!consignment) return 0
    const carExpenses = (maintenanceMap[id] ?? 0) + (transactionExpenseMap[id] ?? 0)
    return splitConsignment(revenueMap[id] ?? 0, carExpenses, consignment, ownerExpensesOf(id)).ownerShare
  }
  const fleetOwnerPayouts = sorted.reduce((s, c) => s + ownerPayoutOf(c.id), 0)
  const generalExpenses = opTx.filter(t => t.car_id == null).reduce((s, t) => s + (Number(t.amount) || 0), 0)
  const fleetNet = fleetGross - fleetMaint - fleetOwnerPayouts - generalExpenses - Object.values(transactionExpenseMap).reduce((s, v) => s + v, 0)

  // Per-car operating net (same formula as the table below) → real ROI for
  // cars with purchase/financing info.
  const today = todayISO()
  const financingByCar = new Map((financing ?? []).map((f) => [f.car_id as number, f]))
  const numOrNull = (v: unknown): number | null => (v == null ? null : Number(v))
  const investmentRows: InvestmentRow[] = sorted
    .filter((c) => !consignmentRows.some((con) => con.car_id === c.id))
    .map((c) => {
      const gross = revenueMap[c.id] ?? 0
      const operatingNet = gross - (maintenanceMap[c.id] ?? 0) - (transactionExpenseMap[c.id] ?? 0)
      const f = financingByCar.get(c.id)
      const hasData = f && (f.purchase_price != null || f.loan_amount != null || f.down_payment != null)
      return {
        carId: c.id,
        name: carDisplayName(c),
        operatingNet,
        roi: hasData
          ? carRoi({
              purchasePrice: numOrNull(f.purchase_price),
              purchaseDate: f.purchase_date,
              downPayment: numOrNull(f.down_payment),
              loan: f.loan_amount != null
                ? { amount: Number(f.loan_amount), aprPct: Number(f.loan_apr), termMonths: Number(f.loan_term_months), firstPaymentDate: f.loan_first_payment_date }
                : null,
              currentValue: numOrNull(f.current_value),
              operatingNet,
              today,
            })
          : null,
      }
    })

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader title="ROI" description="All time · Real return per vehicle from purchase and loan details, plus net profit (earned revenue minus maintenance, owner splits and expenses)." />

      {/* Fleet Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Gross Revenue · All time', value: fmt(fleetGross), color: 'text-white' },
          { label: 'Maintenance Cost', value: fmt(fleetMaint), color: 'text-red-400' },
          { label: 'Owner Payouts', value: fmt(fleetOwnerPayouts), color: 'text-orange-400' },
          { label: 'Business Expenses', value: fmt(generalExpenses), color: 'text-red-400/80' },
          { label: 'Fleet Net Profit', value: fmt(fleetNet), color: fleetNet >= 0 ? 'text-emerald-400' : 'text-red-400' },
        ].map((s) => (
          <div key={s.label} className="kpi-card glass border border-white/[0.14] rounded-2xl p-4">
            <div className="text-[10px] font-bold text-white/55 uppercase tracking-widest mb-2">{s.label}</div>
            <div className={`kpi-value font-bold ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <InvestmentTable rows={investmentRows} />

      <h2 className="text-white font-bold text-base pt-4">Net profit by vehicle</h2>
      {sorted.length === 0 ? (
        <div className="empty-state">
          No fleet data or completed bookings found.
        </div>
      ) : (
        <div className="data-table rounded-2xl">
          <table className="m-cards w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-widest text-white/55 border-b border-white/[0.10] bg-white/[0.04]">
                <th className="px-6 py-4">Vehicle</th>
                <th className="px-6 py-4">Completed Bookings</th>
                <th className="px-6 py-4">Gross Revenue</th>
                <th className="px-6 py-4">Maintenance</th>
                <th className="px-6 py-4">Consignment Split</th>
                <th className="px-6 py-4 text-emerald-400 font-bold">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {sorted.map((c) => {
                const bookings = rows.filter((r) => r.car_id === c.id).length
                const gross = revenueMap[c.id] ?? 0
                const maint = maintenanceMap[c.id] ?? 0

                const consignment = consignmentByCar.get(c.id)
                const ownerPayout = ownerPayoutOf(c.id)
                const splitLabel = consignment
                  ? hasCustomExpensePct(consignment)
                    ? `${ownerRevenuePct(consignment)}% rev · ${ownerExpensePct(consignment)}% exp`
                    : `${ownerRevenuePct(consignment)}%`
                  : ''

                const otherExp = transactionExpenseMap[c.id] ?? 0
                const netProfit = gross - maint - ownerPayout - otherExp

                return (
                  <tr key={c.id} className="hover:bg-white/5 transition-colors group">
                    <td data-primary className="px-6 py-4 text-white font-medium">
                      {carDisplayName(c)}
                      {consignment && (
                        <div className="text-[10px] text-primary/80 uppercase tracking-widest mt-1">
                          Owned by: {consignment.owner_name}
                        </div>
                      )}
                    </td>
                    <td data-label="Bookings" className="px-6 py-4 text-white/65">{bookings} booking{bookings === 1 ? '' : 's'}</td>
                    <td data-label="Gross revenue" className="px-6 py-4 text-white font-medium">{fmt(gross)}</td>
                    <td data-label="Maintenance" className="px-6 py-4 text-red-400/80">
                      {maint > 0 ? `-${fmt(maint)}` : '—'}
                    </td>
                    <td data-label="Owner split" className="px-6 py-4 text-orange-400/80">
                      {!consignment || ownerPayout === 0
                        ? '—'
                        : ownerPayout > 0
                          ? `-${fmt(ownerPayout)} (${splitLabel})`
                          : `+${fmt(-ownerPayout)} owed by owner (${splitLabel})`}
                    </td>
                    <td data-label="Net profit" className={`px-6 py-4 font-bold bg-white/[0.02] max-md:bg-transparent max-md:text-base group-hover:bg-transparent transition-colors ${netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {fmt(netProfit)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {/* General expenses footer note */}
          {generalExpenses > 0 && (
            <div className="px-4 md:px-6 py-4 border-t border-white/[0.10] bg-white/[0.03] flex items-center justify-between gap-4 max-md:mt-3 max-md:rounded-2xl max-md:border">
              <span className="text-[11px] text-white/55 uppercase tracking-widest font-bold">
                General Business Expenses (not per-vehicle — deducted from fleet net)
              </span>
              <span className="text-red-400/80 font-medium text-sm">-{fmt(generalExpenses)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
