import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import PageHeader from '@/components/dashboard/PageHeader'
import StatCard from '@/components/dashboard/StatCard'
import MaintenanceTable, { type MaintenanceExpense } from './MaintenanceTable'
import MaintenanceAlerts from './MaintenanceAlerts'
import FleetMileagePanel from './FleetMileagePanel'
import type { CarService, Car } from '@/lib/supabase/types'
import { formatMoney } from '@/lib/utils/format'
import { fetchConsignedCarIds, sortCarsOwnedFirst } from '@/lib/fleet/ownership'
import { todayISO } from '@/lib/finance/revenue'
import { currentReminders, carDue } from '@/lib/maintenance/reminders'
import { getDashLang } from '@/lib/i18n/dashboard-server'
import { MAINTENANCE_TEXT } from '@/lib/i18n/maintenance'
import { expenseGroup } from '@/lib/finance/pnl'
import { expenseIdFromNote } from '@/lib/maintenance/expense-reminder'

export default async function MaintenancePage() {
  const { supabase, tenantId } = await requireTenantId()
  const lang = await getDashLang()
  const t = MAINTENANCE_TEXT[lang]

  const [{ data: services }, { data: cars }, consignedIds, { data: expenseRows }] = await Promise.all([
    supabase
      .from('car_services')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('service_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('cars').select('id, make, model, model_full, mileage, status, telematics_device_id').eq('tenant_id', tenantId).order('make'),
    fetchConsignedCarIds(supabase, tenantId),
    supabase
      .from('transactions')
      .select('id, car_id, transaction_date, category, description, amount')
      .eq('tenant_id', tenantId)
      .eq('type', 'expense')
      .order('transaction_date', { ascending: false }),
  ])

  // All service rows feed the reminders. Rows that only hold the next-service
  // reminder of a Finance expense are shown on that expense, not as services.
  const rows = (services as CarService[]) ?? []
  const reminderByExpense = new Map<string, CarService>()
  const serviceRows: CarService[] = []
  for (const r of rows) {
    const expenseId = expenseIdFromNote(r.notes)
    if (expenseId) reminderByExpense.set(expenseId, r)
    else serviceRows.push(r)
  }
  const allCars = sortCarsOwnedFirst((cars as Car[]) ?? [], consignedIds)
  // Retired vehicles keep their history in the log, but get no alerts or mileage row.
  const activeCars = allCars.filter((c) => c.status !== 'retired')

  // Maintenance and repair expenses logged in Finance. A service with a cost
  // already creates its own expense (linked by transaction_id), so those are
  // left out here to avoid counting the same money twice.
  const linkedExpenseIds = new Set(serviceRows.map((r) => r.transaction_id).filter(Boolean))
  const financeExpenses = ((expenseRows ?? []) as MaintenanceExpense[])
    .filter((e) => expenseGroup(e.category) === 'maintenance' && !linkedExpenseIds.has(e.id))
    .map((e) => {
      const reminder = reminderByExpense.get(e.id)
      return reminder
        ? { ...e, next_service_date: reminder.next_service_date, next_service_mileage: reminder.next_service_mileage }
        : e
    })

  const totalCost =
    serviceRows.reduce((s, r) => s + (Number(r.cost) || 0), 0) +
    financeExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0)

  // Vehicles overdue or due soon, by date or mileage. Only the latest record of
  // each service type counts, so this matches the alerts and the mileage table.
  const today = todayISO()
  const reminders = currentReminders(rows)
  const states = activeCars.map((c) => carDue(c.id, c.mileage, reminders, today).state)
  const overdue = states.filter((s) => s === 'overdue').length
  const dueSoon = states.filter((s) => s === 'soon').length

  const trackedCars = activeCars.filter((c) => (c.mileage ?? 0) > 0)
  const avgMileage = trackedCars.length > 0
    ? Math.round(trackedCars.reduce((acc, car) => acc + (car.mileage || 0), 0) / trackedCars.length)
    : 0

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <PageHeader title={t.pageTitle} description={t.pageDescription} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label={t.statRecords} value={serviceRows.length + financeExpenses.length} />
        <StatCard label={t.statCost} value={formatMoney(totalCost, { cents: false })} sub={financeExpenses.length > 0 ? t.statCostSub : undefined} />
        <StatCard label={t.statOverdue} value={overdue} sub={dueSoon > 0 ? t.statDueSoon(dueSoon) : t.statNothingDue} />
        <StatCard label={t.statMileage} value={`${avgMileage.toLocaleString()} mi`} sub={trackedCars.length > 0 ? t.statAcross(trackedCars.length) : undefined} />
      </div>

      <MaintenanceAlerts services={rows} cars={activeCars} lang={lang} />

      <FleetMileagePanel cars={activeCars} allCars={allCars} services={rows} lang={lang} />

      <div className="bg-white/5 border border-white/10 rounded-3xl p-4 md:p-6 glass">
        <div className="mb-6">
          <h3 className="text-sm font-bold text-white tracking-wide">{t.logTitle}</h3>
          <p className="text-[12px] text-white/50 mt-0.5">{t.logHint}</p>
        </div>
        <MaintenanceTable services={serviceRows} expenses={financeExpenses} cars={allCars} lang={lang} />
      </div>
    </div>
  )
}
