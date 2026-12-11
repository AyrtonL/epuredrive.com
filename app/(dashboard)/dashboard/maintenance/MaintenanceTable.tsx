'use client'

import { useState, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { CarService, Car } from '@/lib/supabase/types'
import { deleteService } from './actions'
import ServiceModal from './ServiceModal'
import { useToast } from '@/components/ui/Toast'
import { carDisplayName } from '@/lib/utils/car-display-name'
import type { DashLang } from '@/lib/i18n/dashboard'
import { MAINTENANCE_TEXT, serviceTypeLabel, formatDay } from '@/lib/i18n/maintenance'
import { formatMoney } from '@/lib/utils/format'

const PAGE_SIZE = 15

/** A maintenance or repair expense logged in Finance and not tied to a service record. */
export interface MaintenanceExpense {
  id: string
  car_id: number | null
  transaction_date: string | null
  category: string | null
  description: string | null
  amount: number | string | null
  /** From the expense's own next-service reminder, when it has one. */
  next_service_date?: string | null
  next_service_mileage?: number | null
}

type LogRow =
  | { source: 'service'; key: string; date: string; carId: number | null; s: CarService }
  | { source: 'expense'; key: string; date: string; carId: number | null; e: MaintenanceExpense }

interface Props {
  services: CarService[]
  /** Maintenance expenses from Finance, shown in the same log so nothing is logged twice. */
  expenses?: MaintenanceExpense[]
  /** Every vehicle, retired ones included, so old records keep their names. */
  cars: Car[]
  lang: DashLang
}

export default function MaintenanceTable({ services, expenses = [], cars, lang }: Props) {
  const t = MAINTENANCE_TEXT[lang]
  const router = useRouter()
  const toast = useToast()
  const [filter, setFilter] = useState('')
  const [isPending, startTransition] = useTransition()
  
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<CarService | null>(null)

  const carMap = useMemo(() => {
    return Object.fromEntries(cars.map((c) => [c.id, `${carDisplayName(c)}`]))
  }, [cars])

  // Services and Finance expenses together, newest first.
  const rows = useMemo<LogRow[]>(() => {
    const list: LogRow[] = [
      ...services.map((s) => ({ source: 'service' as const, key: `s-${s.id}`, date: s.service_date ?? '', carId: s.car_id, s })),
      ...expenses.map((e) => ({ source: 'expense' as const, key: `e-${e.id}`, date: e.transaction_date ?? '', carId: e.car_id, e })),
    ]
    return list.sort((a, b) => b.date.localeCompare(a.date))
  }, [services, expenses])

  const filtered = useMemo(() => {
    const q = filter.toLowerCase()
    if (!q) return rows
    return rows.filter((r) => {
      const words = r.source === 'service'
        ? [r.s.description, r.s.provider, serviceTypeLabel(r.s.service_type, lang)]
        : [r.e.description, t.fromFinance]
      return (
        words.some((w) => (w ?? '').toLowerCase().includes(q)) ||
        carMap[r.carId ?? -1]?.toLowerCase().includes(q) ||
        r.date.includes(q) ||
        formatDay(r.date, lang).toLowerCase().includes(q)
      )
    })
  }, [rows, filter, carMap, lang, t])

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, page])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  function handleDelete(id: string) {
    if (!confirm(t.deleteConfirm)) return
    startTransition(async () => {
      const result = await deleteService(id)
      if (result.error) {
        toast.error(result.error)
        return
      }
      router.refresh()
    })
  }

  function openNew() {
    setEditingService(null)
    setModalOpen(true)
  }

  function openEdit(s: CarService) {
    setEditingService(s)
    setModalOpen(true)
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 md:gap-4 mb-6 justify-between items-stretch md:items-center">
        <input
          type="text"
          placeholder={t.searchPlaceholder}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value)
            setPage(1)
          }}
          className="w-full md:max-w-sm dash-input px-4 py-3"
        />
        <button
          onClick={openNew}
          className="bg-white text-black hover:bg-white/90 px-6 py-3 rounded-xl text-sm font-bold transition-all shadow-lg shadow-white/10"
        >
          {t.logMaintenance}
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="empty-state">
          {filter ? t.noMatches : t.emptyLog}
        </p>
      ) : (
        <>
          <div className="data-table">
            <table className="m-cards w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-widest text-white/55 border-b border-white/[0.10] bg-white/[0.04]">
                  <th className="py-4 pl-6 pr-4">{t.colVehicle}</th>
                  <th className="py-4 pr-4">{t.colType}</th>
                  <th className="py-4 pr-4">{t.colDate}</th>
                  <th className="py-4 pr-4">{t.colDescription}</th>
                  <th className="py-4 pr-4">{t.colNext}</th>
                  <th className="py-4 pr-4">{t.colCost}</th>
                  <th className="py-4 pr-6 text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {paginated.map((r) => {
                  const vehicle = r.carId ? carMap[r.carId] ?? t.car(r.carId) : '—'
                  if (r.source === 'expense') {
                    const e = r.e
                    return (
                      <tr key={r.key} className="hover:bg-white/5 transition-colors">
                        <td data-primary className="py-4 pl-6 pr-4 font-semibold text-white tracking-wide">{vehicle}</td>
                        <td data-badge className="py-4 pr-4">
                          <span className="px-2.5 py-1 bg-sky-500/15 text-sky-200 rounded-full text-[10px] font-bold uppercase border border-sky-400/25 whitespace-nowrap">
                            {t.fromFinance}
                          </span>
                        </td>
                        <td data-label={t.colDate} className="py-4 pr-4 text-white/80 font-medium whitespace-nowrap">
                          {formatDay(e.transaction_date, lang)}
                        </td>
                        <td data-label={t.colDescription} className="py-4 pr-4 text-white/70">
                          <div className="line-clamp-2 max-w-xs">{e.description || '—'}</div>
                        </td>
                        <td data-label={t.colNext} className="py-4 pr-4">
                          {e.next_service_date || e.next_service_mileage != null ? (
                            <div className="space-y-0.5">
                              {e.next_service_date && <div className="text-xs text-white/80 font-medium">{formatDay(e.next_service_date, lang)}</div>}
                              {e.next_service_mileage != null && <div className="text-[11px] text-white/55">{e.next_service_mileage.toLocaleString()} mi</div>}
                            </div>
                          ) : <span className="text-white/40">—</span>}
                        </td>
                        <td data-label={t.colCost} className="py-4 pr-4 text-white font-medium">
                          {e.amount != null ? formatMoney(Number(e.amount)) : '—'}
                        </td>
                        <td data-actions className="py-4 pr-6 text-right">
                          <Link href="/dashboard/finance/expenses" className="text-white/65 hover:text-white transition-colors text-xs font-semibold">
                            {t.editInFinance}
                          </Link>
                        </td>
                      </tr>
                    )
                  }
                  const s = r.s
                  return (
                  <tr key={r.key} className="hover:bg-white/5 transition-colors">
                    <td data-primary className="py-4 pl-6 pr-4 font-semibold text-white tracking-wide">
                      {vehicle}
                    </td>
                    <td data-badge className="py-4 pr-4">
                      <span className="px-2.5 py-1 bg-white/10 text-white/80 rounded-full text-[10px] font-bold uppercase border border-white/5 whitespace-nowrap">
                        {serviceTypeLabel(s.service_type, lang)}
                      </span>
                    </td>
                    <td data-label={t.colDate} className="py-4 pr-4 text-white/80 font-medium whitespace-nowrap">
                      {formatDay(s.service_date, lang)}
                    </td>
                    <td data-label={t.colDescription} className="py-4 pr-4 text-white/70">
                      <div className="line-clamp-2 max-w-xs">
                        {s.description || '—'}
                        {s.provider && <div className="text-[11px] text-white/50 mt-0.5">{t.at(s.provider)}</div>}
                      </div>
                    </td>
                    <td data-label={t.colNext} className="py-4 pr-4">
                      {s.next_service_date || s.next_service_mileage != null ? (
                        <div className="space-y-0.5">
                          {s.next_service_date && <div className="text-xs text-white/80 font-medium">{formatDay(s.next_service_date, lang)}</div>}
                          {s.next_service_mileage != null && <div className="text-[11px] text-white/55">{s.next_service_mileage.toLocaleString()} mi</div>}
                        </div>
                      ) : '—'}
                    </td>
                    <td data-label={t.colCost} className="py-4 pr-4 text-white font-medium">
                      {s.cost != null ? formatMoney(Number(s.cost)) : '—'}
                    </td>
                    <td data-actions className="py-4 pr-6 text-right space-x-3">
                      <button
                        onClick={() => openEdit(s)}
                        className="text-white/65 hover:text-white transition-colors text-xs font-semibold"
                      >
                        {t.edit}
                      </button>
                      <button
                        onClick={() => handleDelete(s.id)}
                        disabled={isPending}
                        className="text-white/45 hover:text-red-400 transition-colors text-xs font-semibold disabled:opacity-50"
                      >
                        {t.delete}
                      </button>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex flex-col sm:flex-row gap-3 items-center justify-between px-2 text-sm text-white/50">
              <div>
                {t.showing((page - 1) * PAGE_SIZE + 1, Math.min(page * PAGE_SIZE, filtered.length), filtered.length)}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg disabled:opacity-30 transition-colors"
                >
                  {t.previous}
                </button>
                <div className="px-3 py-1.5 bg-white/5 rounded-lg text-white font-medium">
                  {page} / {totalPages}
                </div>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg disabled:opacity-30 transition-colors"
                >
                  {t.next}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <ServiceModal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        service={editingService}
        cars={cars}
        lang={lang}
      />
    </div>
  )
}
