'use client'

import { useState, useMemo, useCallback } from 'react'
import type { Reservation, Transaction, Consignment } from '@/lib/supabase/types'
import FleetPerformanceTab from './FleetPerformanceTab'
import DatePicker from '@/components/ui/DatePicker'
import {
  reservationsInRange,
  isEarned,
  revenueBucket,
  todayISO,
  daysAgoISO,
} from '@/lib/finance/revenue'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { formatDate, formatMoney } from '@/lib/utils/format'
import { isOperatingExpense } from '@/lib/expenses/recurring'
import { ownerRevenuePct, expenseOwnerPct } from '@/lib/consignments/split'
import { buildXeroRows, toXeroCsv, type XeroDateFormat } from '@/lib/accounting/xero-csv'

interface ReportCar {
  id: number
  make: string
  model: string
  model_full: string | null
}

type ReportConsignment = Pick<Consignment, 'car_id' | 'owner_percentage' | 'owner_expense_percentage'>

interface Props {
  reservations: Reservation[]
  expenses: Transaction[]
  cars: ReportCar[]
  consignments: ReportConsignment[]
}

function fmt(n: number) {
  return formatMoney(n, { cents: 'always' })
}

// Timezone-safe (app timezone), not UTC — avoids off-by-one near midnight.
const daysAgo = (n: number) => daysAgoISO(n)
const today = () => todayISO()

export default function ReportsClient({ reservations, expenses, cars, consignments }: Props) {
  const [activeTab, setActiveTab] = useState<'finance' | 'fleet'>('finance')
  const [dateFrom, setDateFrom] = useState(daysAgo(30))
  const [dateTo, setDateTo] = useState(today())
  const [xeroDateFormat, setXeroDateFormat] = useState<XeroDateFormat>('MDY')

  const presets = [
    { label: 'Last 7 days', from: daysAgo(7), to: today() },
    { label: 'Last 30 days', from: daysAgo(30), to: today() },
    { label: 'Last 90 days', from: daysAgo(90), to: today() },
    { label: 'This year', from: `${new Date().getFullYear()}-01-01`, to: today() },
  ]

  function applyPreset(from: string, to: string) {
    setDateFrom(from)
    setDateTo(to)
  }

  // Reservations that OVERLAP the window (not just those entirely inside it) —
  // the old containment filter dropped long rentals near the range edges.
  // Also excludes cancelled.
  const filteredAllRes = useMemo(
    () => reservationsInRange(reservations, dateFrom, dateTo),
    [reservations, dateFrom, dateTo]
  )

  // Earned revenue = completed only (the shared policy). Confirmed/active are
  // surfaced separately as A/R and in-progress, not counted as revenue.
  const filteredRes = useMemo(() => filteredAllRes.filter(isEarned), [filteredAllRes])

  // Filter expenses by date range
  const filteredExp = useMemo(() => {
    return expenses.filter((e) => {
      if (!e.transaction_date) return false
      return e.transaction_date >= dateFrom && e.transaction_date <= dateTo
    })
  }, [expenses, dateFrom, dateTo])

  // Consignment cars: the company only keeps its cut of the revenue, and only
  // pays its cut of the car's expenses — the owner's expense share comes out
  // of the owner's payout (see lib/consignments/split.ts). Map car_id → both
  // percentages so every figure below is the company's real number.
  const splitByCar = useMemo(() => {
    const map = new Map<number, { revenuePct: number; consignment: ReportConsignment }>()
    consignments.forEach((c) => {
      if (c.car_id != null) {
        map.set(c.car_id, { revenuePct: ownerRevenuePct(c), consignment: c })
      }
    })
    return map
  }, [consignments])

  const companyAmount = useCallback((r: Pick<Reservation, 'car_id' | 'total_amount'>): number => {
    const total = Number(r.total_amount) || 0
    const split = r.car_id != null ? splitByCar.get(r.car_id) : undefined
    return split ? total * (1 - split.revenuePct / 100) : total
  }, [splitByCar])

  /** The company's portion of an expense (the owner's share is billed to the owner). */
  const companyExpense = useCallback((e: Pick<Transaction, 'car_id' | 'amount' | 'owner_expense_percentage'>): number => {
    const total = Number(e.amount) || 0
    const split = e.car_id != null ? splitByCar.get(e.car_id) : undefined
    // The expense's own owner % wins over the contract's general expense %.
    return split ? total * (1 - expenseOwnerPct(e, split.consignment) / 100) : total
  }, [splitByCar])

  // Revenue = earned (completed) only, net of consignment owner splits. A/R =
  // confirmed/pending (booked, unearned) taken from the full non-cancelled set
  // — no longer double-counted in revenue.
  const totalRevenue = filteredRes.reduce((s, r) => s + companyAmount(r), 0)
  const accountsReceivable = filteredAllRes
    .filter((r) => revenueBucket(r.status) === 'upcoming')
    .reduce((s, r) => s + companyAmount(r), 0)
  // Loan principal is debt repayment, not a cost — it's listed but not subtracted.
  // Consigned-car expenses count only the company's share.
  const totalExpenses = filteredExp.filter(isOperatingExpense).reduce((s, e) => s + companyExpense(e), 0)
  const netProfit = totalRevenue - totalExpenses
  
  // Utilization Logic
  const utilization = useMemo(() => {
    if (cars.length === 0) return 0
    const start = new Date(dateFrom)
    const end = new Date(dateTo)
    const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1)
    
    let reservedDays = 0
    filteredAllRes.forEach(r => {
      if (r.status === 'cancelled') return
      const p = new Date(r.pickup_date!)
      const rt = new Date(r.return_date || r.pickup_date!)
      const overlapStart = Math.max(start.getTime(), p.getTime())
      const overlapEnd = Math.min(end.getTime(), rt.getTime())
      if (overlapEnd > overlapStart) {
        reservedDays += Math.ceil((overlapEnd - overlapStart) / (1000 * 60 * 60 * 24))
      }
    })
    
    return Math.min(100, Math.round((reservedDays / (cars.length * days)) * 100))
  }, [cars, dateFrom, dateTo, filteredAllRes])

  // Source Distribution — only buckets that actually occur (no always-zero 'direct')
  const sources = useMemo(() => {
    const map: Record<string, number> = {}
    filteredRes.forEach(r => {
      const key = (r.source ?? 'admin').toLowerCase()
      map[key] = (map[key] || 0) + 1
    })
    return map
  }, [filteredRes])

  // Revenue grouped by car — keyed on car id (grouping by `model` string
  // collapsed distinct cars that share a model).
  const byCar = useMemo(() => {
    const map = new Map<number, number>()
    filteredRes.forEach(r => {
      if (r.car_id == null) return
      map.set(r.car_id, (map.get(r.car_id) ?? 0) + companyAmount(r))
    })
    return Array.from(map.entries())
      .map(([carId, total]) => {
        const car = cars.find(c => c.id === carId)
        const name = car ? `${carDisplayName(car)}` : `Car #${carId}`
        return [name, total] as [string, number]
      })
      .sort(([, a], [, b]) => b - a)
  }, [filteredRes, cars, companyAmount])

  // Revenue grouped by month
  const byMonth = useMemo(() => {
    const map: Record<string, number> = {}
    filteredRes.forEach((r) => {
      const month = r.pickup_date!.slice(0, 7)
      map[month] = (map[month] ?? 0) + companyAmount(r)
    })
    return Object.entries(map).sort(([a], [b]) => b.localeCompare(a))
  }, [filteredRes, companyAmount])

  const maxMonth = byMonth.length > 0 ? Math.max(...byMonth.map(([, v]) => v)) : 1

  // Growth Assessment Logic
  const hasGrowthData = byMonth.length >= 2
  const growthAssessment = useMemo(() => {
    if (byMonth.length < 2) return { status: 'Analyzing...', color: 'text-white/40', advice: 'Collect more data for trend analysis.' }
    const current = byMonth[0][1]
    const previous = byMonth[1][1]
    const change = previous > 0 ? ((current - previous) / previous) * 100 : 0
    
    if (change > 15) return { status: 'Surging Growth', color: 'text-emerald-400', advice: 'Revenue up significantly. Consider expanding your fleet to meet rising demand.' }
    if (change > 5) return { status: 'Steady Growth', color: 'text-primary', advice: 'Consistent performance. Focus on maintaining high-quality service for repeat bookings.' }
    if (change < -15) return { status: 'Action Required', color: 'text-red-400', advice: 'Revenue down sharply. Audit vehicle pricing and utilization mix immediately.' }
    if (change < -5) return { status: 'Cooling Off', color: 'text-orange-400', advice: 'Slight dip detected. Increase marketing or refresh vehicle galleries to boost interest.' }
    return { status: 'Stable', color: 'text-white/60', advice: 'Performance is sideways. Optimize operations to improve net margins.' }
  }, [byMonth])

  // Parity Ledger: Combine recent reservations and expenses into a single audit trail
  const recentLedger = useMemo(() => {
    const combined = [
      ...filteredAllRes.map(r => ({
        type: 'BOOKING',
        date: r.pickup_date,
        label: `${r.customer_name} — ${cars.find(c => c.id === r.car_id)?.model || 'Car'}`,
        amount: companyAmount(r),
        status: r.status,
        color: 'text-emerald-400'
      })),
      ...filteredExp.map(e => ({
        type: 'EXPENSE',
        date: e.transaction_date,
        label: e.description || e.category || 'General Expense',
        amount: -companyExpense(e),
        status: 'PAID',
        color: 'text-red-400'
      }))
    ]
    return combined.sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 15)
  }, [filteredAllRes, filteredExp, cars, companyAmount, companyExpense])

  // CSV Export
  function exportCSV() {
    const header = ['Date', 'Customer', 'Email', 'Phone', 'Total', 'Status']
    const rows = filteredRes.map((r) => [
      r.pickup_date ?? '',
      r.customer_name ?? '',
      r.customer_email ?? '',
      r.customer_phone ?? '',
      companyAmount(r),
      r.status ?? '',
    ])
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `revenue-report-${dateFrom}_to_${dateTo}.csv`
    a.click()
  }

  // Bank-statement CSV for Xero: full booking totals in, full expenses out.
  function exportXeroCSV() {
    const carName = (id: number | null | undefined) => {
      const car = cars.find((c) => c.id === id)
      return car ? carDisplayName(car) : null
    }
    const rows = buildXeroRows(
      filteredRes.map((r) => ({
        pickup_date: r.pickup_date,
        total_amount: r.total_amount,
        customer_name: r.customer_name,
        booking_code: r.booking_code,
        carName: carName(r.car_id),
      })),
      filteredExp.map((e) => ({
        transaction_date: e.transaction_date,
        amount: e.amount,
        category: e.category,
        description: e.description,
        carName: carName(e.car_id),
      })),
      xeroDateFormat,
    )
    const blob = new Blob(['\uFEFF' + toXeroCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `xero-import-${dateFrom}_to_${dateTo}.csv`
    a.click()
  }

  function exportExpensesCSV() {
    const header = ['Date', 'Category', 'Description', 'Amount']
    const rows = filteredExp.map((e) => [
      e.transaction_date ?? '',
      e.category ?? '',
      e.description ?? '',
      e.amount ?? 0,
    ])
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `expenses-report-${dateFrom}_to_${dateTo}.csv`
    a.click()
  }

  return (
    <div className="space-y-8 pb-12">

      {/* Tab Switcher */}
      <div className="flex gap-1 bg-white/5 border border-white/10 rounded-2xl p-1 w-fit">
        {(['finance', 'fleet'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
              activeTab === tab
                ? 'bg-white/10 text-white shadow-sm'
                : 'text-white/40 hover:text-white/70'
            }`}
          >
            {tab === 'finance' ? 'Finance' : 'Fleet Performance'}
          </button>
        ))}
      </div>

      {/* Date Range Controls */}
      <div className="glass border border-white/10 rounded-3xl p-6">
        <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-end justify-between flex-wrap">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-white/30 uppercase tracking-widest">Date Range Start</label>
              <DatePicker value={dateFrom} onChange={setDateFrom}
                className="bg-white/5 border border-white/10 text-white rounded-2xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-white/30 uppercase tracking-widest">Date Range End</label>
              <DatePicker value={dateTo} onChange={setDateTo} min={dateFrom || undefined}
                className="bg-white/5 border border-white/10 text-white rounded-2xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button key={p.label} onClick={() => applyPreset(p.from, p.to)}
                className={`text-[10px] uppercase tracking-widest font-black px-4 py-2.5 rounded-xl transition-all border ${
                  dateFrom === p.from && dateTo === p.to
                    ? 'bg-white text-black border-white shadow-lg shadow-white/10'
                    : 'bg-white/5 text-white/40 border-white/10 hover:bg-white/10 hover:text-white'
                }`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Fleet Performance Tab */}
      {activeTab === 'fleet' && (
        <FleetPerformanceTab
          reservations={reservations}
          cars={cars}
          dateFrom={dateFrom}
          dateTo={dateTo}
        />
      )}

      {/* Finance Tab Content */}
      {activeTab === 'finance' && <>

      {/* Summary Stats */}
      <div className={`grid grid-cols-2 gap-4 md:gap-6 ${hasGrowthData ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        {[
          { label: 'Gross Revenue', value: fmt(totalRevenue), color: 'text-emerald-400' },
          { label: 'Accounts Receivable', value: fmt(accountsReceivable), color: 'text-orange-400' },
          { label: 'Net Profit', value: fmt(netProfit), color: netProfit >= 0 ? 'text-primary' : 'text-red-400' },
          { label: 'Fleet Utilization', value: `${utilization}%`, color: 'text-white' },
        ].map((s) => (
          <div key={s.label} className="kpi-card glass border border-white/10 rounded-3xl p-4 md:p-6 relative overflow-hidden group">
            <div className={`absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full blur-3xl -mr-12 -mt-12 transition-all duration-500 group-hover:bg-primary/10`} />
            <div className="text-[10px] font-black text-white/55 uppercase tracking-widest mb-3 relative z-10">{s.label}</div>
            <div className={`kpi-value font-black tracking-tight relative z-10 ${s.color}`}>{s.value}</div>
          </div>
        ))}
        {/* Growth Assessment Card — hidden until there are two months to compare */}
        {hasGrowthData && (
        <div className="glass border border-white/10 rounded-3xl p-6 md:col-span-1 relative overflow-hidden group">
          <div className="text-[10px] font-black text-white/55 uppercase tracking-widest mb-3">Growth Outlook</div>
          <div className={`text-xl font-black tracking-tighter mb-2 ${growthAssessment.color}`}>{growthAssessment.status}</div>
          <p className="text-[12px] text-white/55 leading-relaxed">{growthAssessment.advice}</p>
        </div>
        )}
      </div>

      {/* Recent activity */}
      <div className="glass border border-white/10 rounded-3xl md:rounded-[2.5rem] p-5 md:p-10 overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[100px] -mr-32 -mt-32" />
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 md:mb-10 relative z-10">
          <div>
            <h3 className="text-white font-bold text-base">Recent Activity</h3>
            <p className="text-[10px] text-white/20 uppercase tracking-[.3em] font-black mt-1">Latest bookings and expenses in this range</p>
          </div>
          <div className="flex gap-4">
             <div className="px-5 py-2.5 rounded-xl border border-white/5 bg-white/5 flex flex-col items-end">
               <span className="text-[8px] font-black uppercase tracking-widest text-white/20">Operational Margin</span>
               <span className="text-xs font-black text-white">{((netProfit / (totalRevenue || 1)) * 100).toFixed(1)}%</span>
             </div>
          </div>
        </div>

        <div className="overflow-x-auto relative z-10">
          <table className="m-cards w-full text-left">
            <thead>
              <tr className="text-[10px] font-black uppercase tracking-widest text-white/20 border-b border-white/5">
                <th className="pb-4 px-4">Date</th>
                <th className="pb-4 px-4">Description</th>
                <th className="pb-4 px-4">Status</th>
                <th className="pb-4 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-outfit">
              {recentLedger.map((item, idx) => (
                <tr key={idx} className="group hover:bg-white/5 transition-all duration-300">
                  <td data-label="Date" className="py-5 px-4">
                    <span className="text-[11px] font-black text-white/40 group-hover:text-white/60 transition-colors">{formatDate(item.date)}</span>
                  </td>
                  <td data-primary className="py-5 px-4">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black uppercase tracking-widest text-primary/50 mb-0.5">{item.type}</span>
                      <span className="text-xs font-black text-white/80 group-hover:text-white transition-colors uppercase tracking-tight">{item.label}</span>
                    </div>
                  </td>
                  <td data-label="Status" className="py-5 px-4">
                     <span className="px-3 py-1 rounded-lg bg-white/5 border border-white/5 text-[9px] font-black uppercase tracking-widest text-white/40">
                       {item.status}
                     </span>
                  </td>
                  <td data-badge className={`py-5 px-4 text-right font-black text-sm whitespace-nowrap ${item.color}`}>
                     {item.amount >= 0 ? '+' : ''}{fmt(item.amount)}
                  </td>
                </tr>
              ))}
              {recentLedger.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-20 text-center text-white/20 text-sm font-black uppercase tracking-widest">No activity in this date range</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Source Mix */}
        <div className="glass border border-white/10 rounded-3xl md:rounded-[2.5rem] p-5 md:p-10 lg:col-span-1">
          <h3 className="text-white font-bold text-base mb-8">Booking Sources</h3>
          <div className="space-y-8">
            {Object.entries(sources).map(([src, count]) => {
              const total = Object.values(sources).reduce((a, b) => a + b, 0)
              const pct = total > 0 ? (count / total) * 100 : 0
              const color = src === 'turo' ? 'bg-[#EA4335]' : src === 'direct' ? 'bg-primary' : 'bg-white/20'
              return (
                <div key={src} className="space-y-3">
                  <div className="flex justify-between items-end text-[10px] font-black uppercase tracking-widest">
                    <span className="text-white/40">{src}</span>
                    <span className="text-white">{count} ({pct.toFixed(0)}%)</span>
                  </div>
                  <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                    <div className={`h-full ${color} rounded-full transition-all duration-1000`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Revenue by Car */}
        <div className="glass border border-white/10 rounded-3xl md:rounded-[2.5rem] p-5 md:p-10 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <h3 className="text-white font-bold text-base">Revenue per Vehicle</h3>
            <span className="text-[10px] text-white/30 font-bold uppercase tracking-widest">Top earners first</span>
          </div>
          <div className="space-y-8">
            {byCar.slice(0, 5).map(([model, amount], i) => {
              const max = byCar[0]?.[1] || 1
              const pct = (amount / max) * 100
              return (
                <div key={model} className="flex items-center gap-6">
                  <div className="w-32 text-[10px] font-black uppercase text-white/40 truncate tracking-tight">{model}</div>
                  <div className="flex-1 h-3 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-primary to-primary/40 rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(var(--primary-rgb),0.3)]" style={{ width: `${pct}%`, transitionDelay: `${i * 100}ms` }} />
                  </div>
                  <div className="w-24 text-right text-sm font-black text-white">{fmt(amount)}</div>
                </div>
              )
            })}
            {byCar.length === 0 && <p className="text-white/20 text-center py-12 text-sm">No revenue data for this selection.</p>}
          </div>
        </div>
      </div>

      {/* Xero export */}
      <div className="glass border border-white/10 rounded-3xl md:rounded-[2.5rem] p-5 md:p-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h3 className="text-white font-bold text-base">Export for Xero</h3>
            <p className="text-white/45 text-xs leading-relaxed">
              A bank statement file for this date range: completed bookings as money in (full total) and expenses as money out.
              In Xero, open the bank account, choose Import a Statement, and upload this file. Pick the date format your Xero organisation uses.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <select
              value={xeroDateFormat}
              onChange={(e) => setXeroDateFormat(e.target.value as XeroDateFormat)}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
              aria-label="Date format"
            >
              <option value="MDY" className="bg-[#0d0d0d]">MM/DD/YYYY</option>
              <option value="DMY" className="bg-[#0d0d0d]">DD/MM/YYYY</option>
            </select>
            <button onClick={exportXeroCSV} disabled={filteredRes.length === 0 && filteredExp.length === 0}
              className="flex items-center gap-2 bg-white/10 text-white hover:bg-white/20 disabled:opacity-30 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/10">
              Download for Xero
            </button>
          </div>
        </div>
      </div>

      {/* Revenue by Month */}
      <div className="glass border border-white/10 rounded-3xl md:rounded-[2.5rem] p-5 md:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <h3 className="text-white font-bold text-base">Revenue History</h3>
          <button onClick={exportCSV} disabled={filteredRes.length === 0}
            className="flex items-center gap-2 bg-white text-black hover:bg-white/90 disabled:opacity-30 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all">
            Download Revenue CSV
          </button>
        </div>
        {byMonth.length === 0 ? (
          <p className="text-white/30 text-sm py-12 text-center">No revenue in this date range.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
            {byMonth.map(([month, amount]) => {
              const pct = maxMonth > 0 ? (amount / maxMonth) * 100 : 0
              return (
                <div key={month} className="space-y-2">
                  <div className="flex justify-between items-end mb-1">
                    <span className="text-[11px] font-black text-white/50 uppercase tracking-tight">
                      {new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1).toLocaleDateString('en', { month: 'short', year: 'numeric' })}
                    </span>
                    <span className="text-white font-black">{fmt(amount)}</span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-white/20 rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Expenses Breakdown */}
      <div className="glass border border-white/10 rounded-3xl md:rounded-[2.5rem] p-5 md:p-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <h3 className="text-white font-bold text-base">Expenses</h3>
          <button onClick={exportExpensesCSV} disabled={filteredExp.length === 0}
            className="flex items-center gap-2 bg-white/10 text-white hover:bg-white/20 disabled:opacity-30 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/10">
            Download Expenses CSV
          </button>
        </div>
        {filteredExp.length === 0 ? (
          <p className="text-white/30 text-sm py-12 text-center">No expenses in this date range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="m-cards w-full text-sm">
              <thead>
                <tr className="text-left text-[10px] font-black uppercase tracking-widest text-white/30 border-b border-white/5 bg-black/10">
                  <th className="py-4 px-4">Date</th>
                  <th className="py-4 px-4">Category</th>
                  <th className="py-4 px-4">Description</th>
                  <th className="py-4 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredExp.map((e) => (
                  <tr key={e.id} className="hover:bg-white/5 transition-colors group">
                    <td data-label="Date" className="py-4 px-4 text-white/40 font-bold uppercase tracking-tighter text-[11px]">{e.transaction_date || '—'}</td>
                    <td data-label="Category" className="py-4 px-4">
                      <span className="text-[9px] uppercase tracking-widest font-black px-3 py-1 rounded-lg bg-white/5 text-white/50 border border-white/5">
                        {e.category || 'General'}
                      </span>
                    </td>
                    <td data-primary className="py-4 px-4 text-white/60 font-medium">{e.description || '—'}</td>
                    <td data-badge className="py-4 px-4 text-right text-red-500 font-bold whitespace-nowrap">
                      {fmt(Number(e.amount) || 0)}
                      {e.car_id != null && splitByCar.has(e.car_id) && (
                        <div className="text-[10px] text-white/40 font-medium" title="Consigned car — the owner covers the rest">
                          Company share {fmt(companyExpense(e))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      </>}

    </div>
  )
}
