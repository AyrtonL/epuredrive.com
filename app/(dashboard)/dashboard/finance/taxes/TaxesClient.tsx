'use client'

import { useState, useMemo, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Transaction, TaxSetting, Reservation } from '@/lib/supabase/types'
import DatePicker from '@/components/ui/DatePicker'
import { formatMoney } from '@/lib/utils/format'
import { isOperatingExpense } from '@/lib/expenses/recurring'

interface Props {
  transactions: Transaction[]
  reservations: Reservation[]
  /** Completed bookings that charged tax (Settings > Taxes). */
  taxCollected?: Reservation[]
  taxSettings: TaxSetting[]
  tenantId: string
}

/** Recognition date for a completed rental = when it ended (return), else pickup. */
function recognitionDate(r: Reservation): string | null {
  return r.return_date ?? r.pickup_date ?? null
}

function fmt(n: number) {
  return formatMoney(n, { cents: 'always' })
}

function pct(n: number) {
  return `${(n * 100).toFixed(2)}%`
}

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function localDaysAgo(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function TaxesClient({ transactions, reservations, taxCollected = [], taxSettings: initialSettings, tenantId }: Props) {
  const [dateFrom, setDateFrom] = useState(`${new Date().getFullYear()}-01-01`)
  const [dateTo, setDateTo] = useState(localToday())
  const [settings, setSettings] = useState<TaxSetting[]>(initialSettings)
  const [showSettings, setShowSettings] = useState(false)
  const [editingRate, setEditingRate] = useState<TaxSetting | null>(null)
  const [newName, setNewName] = useState('')
  const [newRate, setNewRate] = useState('')
  const [newAppliesTo, setNewAppliesTo] = useState('all')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const presets = useMemo(() => [
    { label: 'This Year', from: `${new Date().getFullYear()}-01-01`, to: localToday() },
    { label: 'Last Year', from: `${new Date().getFullYear() - 1}-01-01`, to: `${new Date().getFullYear() - 1}-12-31` },
    { label: 'Last 90 days', from: localDaysAgo(90), to: localToday() },
    { label: 'Last 30 days', from: localDaysAgo(30), to: localToday() },
  ], [])

  // Filter transactions by date range
  const filtered = useMemo(() => {
    return transactions.filter(t => {
      if (!t.transaction_date) return false
      return t.transaction_date >= dateFrom && t.transaction_date <= dateTo
    })
  }, [transactions, dateFrom, dateTo])

  // Income comes from COMPLETED reservations (rental revenue), not income
  // transactions (which the app never writes). Each becomes {date, amount}.
  const incomeRows = useMemo(() => {
    return reservations
      .map(r => ({ date: recognitionDate(r), amount: Number(r.total_amount) || 0 }))
      .filter((r): r is { date: string; amount: number } =>
        r.date != null && r.date >= dateFrom && r.date <= dateTo)
  }, [reservations, dateFrom, dateTo])

  // Deductible expenses: loan principal is debt repayment, not a deduction.
  const expenses = useMemo(() => filtered.filter(isOperatingExpense), [filtered])

  // Income-tax style estimate uses percentage rates only; fixed fees (per day / per rental) are charged on bookings
  const activeRates = useMemo(() => settings.filter(s => s.is_active && (s.calc_type ?? 'percent') === 'percent'), [settings])

  // Sales tax and fees charged to renters on completed bookings in the period (not revenue)
  const totalTaxCollected = useMemo(() => taxCollected.reduce((sum, r) => {
    const d = recognitionDate(r)
    return d != null && d >= dateFrom && d <= dateTo ? sum + (Number(r.tax_amount) || 0) : sum
  }, 0), [taxCollected, dateFrom, dateTo])

  // Calculate estimated tax liability based on configured rates
  const totalRevenue = incomeRows.reduce((s, r) => s + r.amount, 0)
  const totalExpenses = expenses.reduce((s, r) => s + (Number(r.amount) || 0), 0)
  const taxableIncome = totalRevenue - totalExpenses

  // Tax breakdown per configured rate
  const taxBreakdown = useMemo(() => {
    return activeRates.map(rate => ({
      ...rate,
      estimated: Math.max(0, taxableIncome) * Number(rate.rate),
    }))
  }, [activeRates, taxableIncome])

  const totalEstimatedTax = taxBreakdown.reduce((s, t) => s + t.estimated, 0)

  // Actual tax expenses recorded (transactions categorized as tax)
  const taxExpenses = useMemo(() => {
    return expenses.filter(r =>
      activeRates.some(rate => (r.category ?? '').toLowerCase() === rate.name.toLowerCase())
    )
  }, [expenses, activeRates])
  const totalTaxPaid = taxExpenses.reduce((s, r) => s + (Number(r.amount) || 0), 0)

  // Quarterly breakdown. Dates are YYYY-MM-DD strings — derive year/quarter by
  // slicing (not new Date(), which parses as UTC and shifts quarters near edges).
  const quarterKey = (d: string) => `${d.slice(0, 4)}-Q${Math.ceil(Number(d.slice(5, 7)) / 3)}`
  const quarters = useMemo(() => {
    const map = new Map<string, { revenue: number; expenses: number; taxPaid: number; estimated: number }>()
    const bump = (key: string) => map.get(key) ?? { revenue: 0, expenses: 0, taxPaid: 0, estimated: 0 }
    for (const r of incomeRows) {
      const key = quarterKey(r.date)
      const entry = bump(key); entry.revenue += r.amount; map.set(key, entry)
    }
    for (const r of expenses) {
      if (!r.transaction_date) continue
      const key = quarterKey(r.transaction_date)
      const entry = bump(key)
      const amt = Number(r.amount) || 0
      entry.expenses += amt
      if (activeRates.some(rate => (r.category ?? '').toLowerCase() === rate.name.toLowerCase())) {
        entry.taxPaid += amt
      }
      map.set(key, entry)
    }
    // Calculate estimated tax per quarter
    Array.from(map.values()).forEach(entry => {
      const taxable = Math.max(0, entry.revenue - entry.expenses)
      entry.estimated = activeRates.reduce((s, rate) => s + taxable * Number(rate.rate), 0)
    })
    return Array.from(map.entries()).sort(([a], [b]) => b.localeCompare(a))
  }, [incomeRows, expenses, activeRates])

  // Monthly breakdown
  const months = useMemo(() => {
    const map = new Map<string, { income: number; expenses: number; tax: number }>()
    const bump = (month: string) => map.get(month) ?? { income: 0, expenses: 0, tax: 0 }
    for (const r of incomeRows) {
      const month = r.date.slice(0, 7)
      const entry = bump(month); entry.income += r.amount; map.set(month, entry)
    }
    for (const r of expenses) {
      if (!r.transaction_date) continue
      const month = r.transaction_date.slice(0, 7)
      const entry = bump(month)
      const amt = Number(r.amount) || 0
      entry.expenses += amt
      if (activeRates.some(rate => (r.category ?? '').toLowerCase() === rate.name.toLowerCase())) {
        entry.tax += amt
      }
      map.set(month, entry)
    }
    return Array.from(map.entries()).sort(([a], [b]) => b.localeCompare(a))
  }, [incomeRows, expenses, activeRates])

  // ---- CRUD operations for tax settings ----
  const clearError = useCallback(() => setError(null), [])

  async function addRate() {
    if (!newName.trim() || !newRate.trim()) return
    const rateVal = parseFloat(newRate) / 100
    if (isNaN(rateVal) || rateVal <= 0 || rateVal > 1) return
    setSaving(true)
    setError(null)
    try {
      const supabase = createClient()
      const { data, error: dbError } = await supabase
        .from('tax_settings')
        .insert({ tenant_id: tenantId, name: newName.trim(), rate: rateVal, applies_to: newAppliesTo })
        .select()
        .single()
      if (dbError) {
        setError(`Failed to add tax rate: ${dbError.message}`)
        return
      }
      setSettings(prev => [...prev, data as TaxSetting])
      setNewName('')
      setNewRate('')
      setNewAppliesTo('all')
    } catch {
      setError('An unexpected error occurred while saving.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleRate(id: string, isActive: boolean) {
    setError(null)
    try {
      const supabase = createClient()
      const { error: dbError } = await supabase
        .from('tax_settings')
        .update({ is_active: !isActive })
        .eq('id', id)
      if (dbError) {
        setError(`Failed to update tax rate: ${dbError.message}`)
        return
      }
      setSettings(prev => prev.map(s => s.id === id ? { ...s, is_active: !isActive } : s))
    } catch {
      setError('An unexpected error occurred.')
    }
  }

  async function deleteRate(id: string) {
    setError(null)
    try {
      const supabase = createClient()
      const { error: dbError } = await supabase
        .from('tax_settings')
        .delete()
        .eq('id', id)
      if (dbError) {
        setError(`Failed to delete tax rate: ${dbError.message}`)
        return
      }
      setSettings(prev => prev.filter(s => s.id !== id))
    } catch {
      setError('An unexpected error occurred.')
    }
  }

  async function updateRate(setting: TaxSetting) {
    const rate = Number(setting.rate)
    if (!setting.name.trim() || isNaN(rate) || rate <= 0 || rate > 1) {
      setError('Invalid rate: name is required and rate must be between 0% and 100%.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const supabase = createClient()
      const { error: dbError } = await supabase
        .from('tax_settings')
        .update({ name: setting.name.trim(), rate, applies_to: setting.applies_to })
        .eq('id', setting.id)
      if (dbError) {
        setError(`Failed to update tax rate: ${dbError.message}`)
        return
      }
      setSettings(prev => prev.map(s => s.id === setting.id ? { ...setting, name: setting.name.trim(), rate } : s))
      setEditingRate(null)
    } catch {
      setError('An unexpected error occurred while saving.')
    } finally {
      setSaving(false)
    }
  }

  // CSV Export
  function exportTaxCSV() {
    const header = ['Month', 'Revenue', 'Expenses', 'Tax Paid', 'Net']
    const rows = months.map(([month, data]) => [
      month,
      data.income.toFixed(2),
      data.expenses.toFixed(2),
      data.tax.toFixed(2),
      (data.income - data.expenses).toFixed(2),
    ])
    const csv = [header, ...rows]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tax-report-${dateFrom}_to_${dateTo}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="space-y-6 pb-12">

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between p-4 rounded-2xl bg-red-500/10 border border-red-500/20">
          <p className="text-red-400 text-sm">{error}</p>
          <button onClick={clearError} className="text-red-400/60 hover:text-red-400 text-xs font-bold ml-4">Dismiss</button>
        </div>
      )}

      {/* Date Range Controls */}
      <div className="glass border border-white/10 rounded-3xl p-6">
        <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-end justify-between flex-wrap">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-white/30 uppercase tracking-widest">From</label>
              <DatePicker value={dateFrom} onChange={setDateFrom}
                className="bg-white/5 border border-white/10 text-white rounded-2xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-white/30 uppercase tracking-widest">To</label>
              <DatePicker value={dateTo} onChange={setDateTo} min={dateFrom || undefined}
                className="bg-white/5 border border-white/10 text-white rounded-2xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button key={p.label} onClick={() => { setDateFrom(p.from); setDateTo(p.to) }}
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

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {[
          { label: 'Gross Revenue', value: fmt(totalRevenue), color: 'text-emerald-400' },
          { label: 'Total Expenses', value: fmt(totalExpenses), color: 'text-red-400' },
          { label: 'Tax Paid', value: fmt(totalTaxPaid), color: 'text-amber-400' },
          { label: 'Estimated Tax Due', value: fmt(totalEstimatedTax), color: 'text-violet-400' },
        ].map((s) => (
          <div key={s.label} className="kpi-card glass border border-white/10 rounded-3xl p-4 md:p-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full blur-3xl -mr-12 -mt-12 transition-all duration-500 group-hover:bg-primary/10" />
            <div className="text-[10px] font-black text-white/55 uppercase tracking-widest mb-3 relative z-10">{s.label}</div>
            <div className={`kpi-value font-black tracking-tight relative z-10 ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {totalTaxCollected > 0 && (
        <div className="glass border border-white/10 rounded-2xl p-4 md:p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-black text-white/55 uppercase tracking-widest">Tax Collected on Bookings</div>
            <div className="text-white/40 text-xs mt-1">Sales tax and fees charged to renters on completed bookings in this period. Not counted as revenue.</div>
          </div>
          <div className="text-xl font-black text-amber-300">{fmt(totalTaxCollected)}</div>
        </div>
      )}

      {/* Tax Rates Breakdown */}
      {taxBreakdown.length > 0 && (
        <div className="glass border border-white/10 rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8">
          <h3 className="text-white font-bold mb-6">Tax Rate Breakdown</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {taxBreakdown.map((tax) => (
              <div key={tax.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white text-sm font-bold">{tax.name}</span>
                  <span className="text-[10px] font-black text-violet-400 uppercase tracking-widest">{pct(Number(tax.rate))}</span>
                </div>
                <div className="text-white/30 text-xs mb-1">
                  Applies to: <span className="text-white/50 capitalize">{tax.applies_to}</span>
                </div>
                <div className="text-lg font-black text-violet-400 mt-2">{fmt(tax.estimated)}</div>
                <div className="text-[10px] text-white/20 uppercase tracking-widest">Estimated liability</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quarterly Summary */}
      {quarters.length > 0 && (
        <div className="glass border border-white/10 rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h3 className="text-white font-bold">Quarterly Summary</h3>
            <button onClick={exportTaxCSV} disabled={months.length === 0}
              className="flex items-center gap-2 bg-white text-black hover:bg-white/90 disabled:opacity-30 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="m-cards w-full text-sm">
              <thead>
                <tr className="text-[10px] font-black uppercase tracking-widest text-white/30 border-b border-white/5">
                  <th className="text-left py-3 px-3">Quarter</th>
                  <th className="text-right py-3 px-3">Revenue</th>
                  <th className="text-right py-3 px-3">Expenses</th>
                  <th className="text-right py-3 px-3">Tax Paid</th>
                  <th className="text-right py-3 px-3">Estimated Due</th>
                  <th className="text-right py-3 px-3">Difference</th>
                </tr>
              </thead>
              <tbody>
                {quarters.map(([key, data]) => {
                  const diff = data.taxPaid - data.estimated
                  return (
                    <tr key={key} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td data-primary className="py-3 px-3 text-white/70 font-bold">{key.replaceAll('-', ' ')}</td>
                      <td data-label="Revenue" className="py-3 px-3 text-right text-emerald-400">{fmt(data.revenue)}</td>
                      <td data-label="Expenses" className="py-3 px-3 text-right text-red-400">{fmt(data.expenses)}</td>
                      <td data-label="Tax paid" className="py-3 px-3 text-right text-amber-400">{fmt(data.taxPaid)}</td>
                      <td data-label="Estimated due" className="py-3 px-3 text-right text-violet-400">{fmt(data.estimated)}</td>
                      <td data-badge className={`py-3 px-3 text-right font-bold ${diff >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {diff >= 0 ? '+' : ''}{fmt(diff)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Monthly Breakdown */}
      <div className="glass border border-white/10 rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8">
        <h3 className="text-white font-bold mb-6">Monthly Breakdown</h3>
        {months.length === 0 ? (
          <p className="text-white/30 text-sm">No transaction data in this date range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="m-cards w-full text-sm">
              <thead>
                <tr className="text-[10px] font-black uppercase tracking-widest text-white/30 border-b border-white/5">
                  <th className="text-left py-3 px-2">Month</th>
                  <th className="text-right py-3 px-2">Revenue</th>
                  <th className="text-right py-3 px-2">Expenses</th>
                  <th className="text-right py-3 px-2">Tax Paid</th>
                  <th className="text-right py-3 px-2">Net</th>
                </tr>
              </thead>
              <tbody>
                {months.map(([month, data]) => {
                  const net = data.income - data.expenses
                  // Build in local time: new Date('YYYY-MM-01') parses as UTC and shows the
                  // previous month in US timezones.
                  const [y, m] = month.split('-').map(Number)
                  const label = new Date(y, m - 1, 1).toLocaleDateString('en-US', { year: 'numeric', month: 'long' })
                  return (
                    <tr key={month} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td data-primary className="py-3 px-2 text-white/70 font-medium">{label}</td>
                      <td data-label="Revenue" className="py-3 px-2 text-right text-emerald-400">{fmt(data.income)}</td>
                      <td data-label="Expenses" className="py-3 px-2 text-right text-red-400">{fmt(data.expenses)}</td>
                      <td data-label="Tax paid" className="py-3 px-2 text-right text-amber-400">{fmt(data.tax)}</td>
                      <td data-badge className={`py-3 px-2 text-right font-bold ${net >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {fmt(net)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tax Settings Panel */}
      <div className="glass border border-white/10 rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-white font-bold">Tax Rate Settings</h3>
              <p className="text-white/30 text-xs">Configure applicable tax rates for your jurisdiction</p>
            </div>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              showSettings
                ? 'bg-white/10 text-white border border-white/20'
                : 'bg-white text-black hover:bg-white/90'
            }`}
          >
            {showSettings ? 'Hide Settings' : 'Configure Rates'}
          </button>
        </div>

        {/* Current rates summary (always visible) */}
        {settings.length > 0 && !showSettings && (
          <div className="flex flex-wrap gap-2">
            {settings.map(s => (
              <span key={s.id} className={`text-[10px] px-3 py-1.5 rounded-full border font-bold uppercase tracking-widest ${
                s.is_active
                  ? 'bg-violet-500/10 border-violet-500/20 text-violet-400'
                  : 'bg-white/5 border-white/5 text-white/20 line-through'
              }`}>
                {s.name} — {pct(Number(s.rate))}
              </span>
            ))}
          </div>
        )}

        {/* Expanded settings panel */}
        {showSettings && (
          <div className="space-y-4 mt-2">
            {/* Existing rates */}
            {settings.map(s => (
              <div key={s.id} className="flex items-center gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                {editingRate?.id === s.id ? (
                  <>
                    <input
                      value={editingRate.name}
                      onChange={e => setEditingRate({ ...editingRate, name: e.target.value })}
                      className="flex-1 bg-white/5 border border-white/10 text-white rounded-lg px-3 py-2 text-sm focus:outline-none"
                    />
                    <input
                      value={(Number(editingRate.rate) * 100).toString()}
                      onChange={e => setEditingRate({ ...editingRate, rate: parseFloat(e.target.value) / 100 || 0 })}
                      className="w-20 bg-white/5 border border-white/10 text-white rounded-lg px-3 py-2 text-sm text-right focus:outline-none"
                      placeholder="%"
                    />
                    <button onClick={() => updateRate(editingRate)} disabled={saving}
                      className="px-3 py-2 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs font-bold hover:bg-emerald-500/30 transition-colors">
                      Save
                    </button>
                    <button onClick={() => setEditingRate(null)}
                      className="px-3 py-2 rounded-lg bg-white/5 text-white/40 text-xs hover:text-white transition-colors">
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex-1">
                      <div className="text-white text-sm font-medium">{s.name}</div>
                      <div className="text-white/20 text-xs mt-0.5">Applies to: {s.applies_to}</div>
                    </div>
                    <span className={`text-sm font-bold ${s.is_active ? 'text-violet-400' : 'text-white/20'}`}>
                      {pct(Number(s.rate))}
                    </span>
                    <button onClick={() => setEditingRate(s)}
                      className="px-3 py-1.5 rounded-lg bg-white/5 text-white/40 text-xs hover:text-white hover:bg-white/10 transition-colors">
                      Edit
                    </button>
                    <button onClick={() => toggleRate(s.id, s.is_active)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        s.is_active
                          ? 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                          : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                      }`}>
                      {s.is_active ? 'Disable' : 'Enable'}
                    </button>
                    <button onClick={() => deleteRate(s.id)}
                      className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 text-xs hover:bg-red-500/20 transition-colors">
                      Delete
                    </button>
                  </>
                )}
              </div>
            ))}

            {/* Add new rate */}
            <div className="p-4 rounded-xl bg-white/[0.02] border border-dashed border-white/10">
              <div className="text-[10px] font-black text-white/20 uppercase tracking-widest mb-3">Add Tax Rate</div>
              <div className="flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[160px] space-y-1">
                  <label className="text-[10px] text-white/30 uppercase tracking-widest font-bold">Name</label>
                  <input
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    placeholder="e.g. Sales Tax"
                    className="w-full bg-white/5 border border-white/10 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>
                <div className="w-24 space-y-1">
                  <label className="text-[10px] text-white/30 uppercase tracking-widest font-bold">Rate %</label>
                  <input
                    value={newRate}
                    onChange={e => setNewRate(e.target.value)}
                    placeholder="7.00"
                    className="w-full bg-white/5 border border-white/10 text-white rounded-xl px-4 py-2.5 text-sm text-right focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>
                <div className="w-36 space-y-1">
                  <label className="text-[10px] text-white/30 uppercase tracking-widest font-bold">Applies To</label>
                  <select
                    value={newAppliesTo}
                    onChange={e => setNewAppliesTo(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none [color-scheme:dark]"
                  >
                    <option value="all">All Income</option>
                    <option value="rental">Rentals Only</option>
                    <option value="service">Services Only</option>
                    <option value="addon">Add-ons Only</option>
                  </select>
                </div>
                <button
                  onClick={addRate}
                  disabled={saving || !newName.trim() || !newRate.trim()}
                  className="bg-white text-black px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-white/90 disabled:opacity-30 transition-all"
                >
                  {saving ? 'Saving...' : 'Add Rate'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tax Tips */}
      <div className="glass border border-amber-500/10 rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8">
        <div className="flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="text-white font-bold text-sm mb-1">How Tax Tracking Works</h3>
            <p className="text-white/40 text-sm leading-relaxed">
              Configure your tax rates above, then categorize expenses using matching names (e.g. &quot;Sales Tax&quot;, &quot;Tourism Tax&quot;) when logging transactions.
              The &quot;Tax Paid&quot; column shows actual payments recorded, while &quot;Estimated Due&quot; calculates liability based on your configured rates applied to taxable income (revenue minus expenses).
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
