'use client'

import { useState, useTransition, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { Reservation, Car, RentalExtra } from '@/lib/supabase/types'
import { updateReservation, deleteReservation, bulkUpdateReservations } from './actions'
import BookingModal from './BookingModal'
import { buildDuplicateDraft } from '@/lib/booking/duplicate'
import RenewalsBanner from './RenewalsBanner'
import DatePicker from '@/components/ui/DatePicker'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { formatDate, formatMoney } from '@/lib/utils/format'
import type { BookingTax } from '@/lib/pricing/taxes'

const STATUS_COLORS: Record<string, string> = {
  confirmed: 'bg-green-500/20 text-green-400',
  pending: 'bg-yellow-500/20 text-yellow-400',
  active: 'bg-blue-500/20 text-blue-400',
  completed: 'bg-white/10 text-white/40',
  cancelled: 'bg-red-500/20 text-red-400',
}

const PAGE_SIZE = 25

function expiringDocs(r: Reservation): string[] {
  if (!r.return_date || r.status === 'completed' || r.status === 'cancelled') return []
  const issues: string[] = []
  if (r.license_expiration_date && r.license_expiration_date < r.return_date) issues.push('License')
  if (r.insurance_expiration_date && r.insurance_expiration_date < r.return_date) issues.push('Insurance')
  return issues
}

// 'YYYY-MM-DD' → 'Dec 12, 2025' for the compact mobile cards.
const shortDate = formatDate

interface Props {
  reservations: Reservation[]
  cars: Car[]
  rentalExtras: RentalExtra[]
  chargePerLevel: number
  cardSurchargeRate: number | null
  bookingTaxes?: BookingTax[]
  /** Pre-filled search, e.g. from the Overview search box (?q=). */
  initialQuery?: string
  /** Long rentals ending soon without a next period (see lib/booking/renewal). */
  renewalsDue?: Reservation[]
  today: string
  /** Open the new-booking form right away (the "New booking" button links here with ?new=1). */
  startNew?: boolean
}

export default function BookingsTable({ reservations, cars, rentalExtras, chargePerLevel, cardSurchargeRate, bookingTaxes = [], initialQuery = '', renewalsDue = [], today, startNew = false }: Props) {
  const router = useRouter()
  const [filter, setFilter] = useState(initialQuery)
  const [statusFilter, setStatusFilter] = useState('')
  const [carFilter, setCarFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [isPending, startTransition] = useTransition()
  
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRes, setEditingRes] = useState<Reservation | null>(null)
  const [draftRes, setDraftRes] = useState<Partial<Reservation> | null>(null)
  const [renewingRes, setRenewingRes] = useState<Reservation | null>(null)

  const carMap = useMemo(() => {
    return Object.fromEntries(cars.map((c) => [c.id, `${carDisplayName(c)}`]))
  }, [cars])

  const filtered = useMemo(() => {
    return reservations.filter((r) => {
      const q = filter.toLowerCase()
      const textMatch = !q ||
        r.customer_name?.toLowerCase().includes(q) ||
        r.customer_email?.toLowerCase().includes(q) ||
        r.booking_code?.toLowerCase().includes(q) ||
        carMap[r.car_id ?? -1]?.toLowerCase().includes(q)
      const statusMatch = !statusFilter || r.status === statusFilter
      const carMatch = !carFilter || String(r.car_id) === carFilter
      const fromMatch = !dateFrom || (r.pickup_date && r.pickup_date >= dateFrom)
      const toMatch = !dateTo || (r.pickup_date && r.pickup_date <= dateTo)
      return textMatch && statusMatch && carMatch && fromMatch && toMatch
    })
  }, [reservations, filter, statusFilter, carFilter, carMap, dateFrom, dateTo])

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, page])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  // Bulk actions
  function toggleAll() {
    if (selectedIds.size === paginated.length && paginated.length > 0) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(paginated.map(r => r.id)))
    }
  }

  function toggleOne(id: string) {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }
  
  function handleBulkComplete() {
    if (!confirm(`Mark ${selectedIds.size} bookings as Completed?`)) return
    startTransition(async () => {
      await bulkUpdateReservations(Array.from(selectedIds), { status: 'completed' })
      setSelectedIds(new Set())
      router.refresh()
    })
  }
  
  function handleExportCsv() {
    if (selectedIds.size === 0) return
    const ids = Array.from(selectedIds)
    const rows = reservations.filter(r => ids.includes(r.id))
    const header = ['Ref #','Customer','Email','Phone','Vehicle','Pickup','Return','Total','Status']
    const csv = [header, ...rows.map(r => [
      r.booking_code ?? '', r.customer_name ?? '', r.customer_email || '', r.customer_phone || '',
      carMap[r.car_id ?? -1] || '', r.pickup_date ?? '', r.return_date ?? '',
      r.total_amount || 0, r.status ?? ''
    ])].map(row => row.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n')
    
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `bookings-export.csv`
    a.click()
    setSelectedIds(new Set())
  }

  function openNew() {
    setEditingRes(null)
    setDraftRes(null)
    setRenewingRes(null)
    setModalOpen(true)
  }

  // Opened from a "New booking" button elsewhere: show the form once, then
  // drop ?new=1 so a refresh doesn't open it again.
  useEffect(() => {
    if (!startNew) return
    openNew()
    const url = new URL(window.location.href)
    url.searchParams.delete('new')
    window.history.replaceState(null, '', url.pathname + url.search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startNew])

  function openEdit(r: Reservation) {
    setEditingRes(r)
    setDraftRes(null)
    setRenewingRes(null)
    setModalOpen(true)
  }

  // New booking pre-filled from `r`, dated for the next period (monthly renters).
  function openDuplicate(r: Reservation) {
    setEditingRes(null)
    setDraftRes(buildDuplicateDraft(r))
    setRenewingRes(null)
    setModalOpen(true)
  }

  // Duplicate into the next period AND complete this one on save (paid month).
  function openRenew(r: Reservation) {
    setEditingRes(null)
    setDraftRes(buildDuplicateDraft(r))
    setRenewingRes(r)
    setModalOpen(true)
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this reservation?')) return
    startTransition(async () => {
      await deleteReservation(id)
      router.refresh()
    })
  }

  return (
    <div>
      <RenewalsBanner
        renewals={renewalsDue}
        carName={(id) => (id ? carMap[id] ?? `Car #${id}` : '—')}
        today={today}
        onRenew={openRenew}
      />
      <div className="flex flex-col md:flex-row gap-3 mb-4 md:mb-6 justify-between items-stretch md:items-center flex-wrap">
        <div className="grid grid-cols-2 md:flex md:flex-wrap gap-2 md:gap-3 flex-1">
          <input
            type="text"
            placeholder="Search by name, email, or car…"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
              setPage(1)
              setSelectedIds(new Set())
            }}
            className="col-span-2 w-full md:max-w-xs dash-input px-4 py-2.5"
          />
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); setSelectedIds(new Set()) }}
            className="min-w-0 dash-input px-3 md:px-4 py-2.5 text-white/75"
          >
            <option value="" className="bg-[#0d0d0d]">All Statuses</option>
            <option value="pending" className="bg-[#0d0d0d]">Pending</option>
            <option value="confirmed" className="bg-[#0d0d0d]">Confirmed</option>
            <option value="active" className="bg-[#0d0d0d]">Active</option>
            <option value="completed" className="bg-[#0d0d0d]">Completed</option>
            <option value="cancelled" className="bg-[#0d0d0d]">Cancelled</option>
          </select>
          <select
            value={carFilter}
            onChange={e => { setCarFilter(e.target.value); setPage(1); setSelectedIds(new Set()) }}
            className="min-w-0 dash-input px-3 md:px-4 py-2.5 text-white/75"
          >
            <option value="" className="bg-[#0d0d0d]">All Vehicles</option>
            {cars.map(c => (
              <option key={c.id} value={c.id} className="bg-[#0d0d0d]">
                {carDisplayName(c)}
              </option>
            ))}
          </select>
          <div className="col-span-2 flex items-center gap-2">
            <div className="flex-1 min-w-0 md:flex-none">
              <DatePicker
                value={dateFrom}
                onChange={v => { setDateFrom(v); setPage(1); setSelectedIds(new Set()) }}
                placeholder="From"
                className="w-full md:w-auto dash-input px-3 py-2.5"
              />
            </div>
            <span className="text-white/30 text-xs">to</span>
            <div className="flex-1 min-w-0 md:flex-none">
              <DatePicker
                value={dateTo}
                onChange={v => { setDateTo(v); setPage(1); setSelectedIds(new Set()) }}
                placeholder="To"
                min={dateFrom || undefined}
                className="w-full md:w-auto dash-input px-3 py-2.5"
              />
            </div>
            {(dateFrom || dateTo) && (
              <button
                onClick={() => { setDateFrom(''); setDateTo(''); setPage(1) }}
                className="text-white/30 hover:text-white text-xs px-2 py-1 transition-colors"
                title="Clear date filter"
              >
                Clear
              </button>
            )}
          </div>
        </div>
        <button
          onClick={openNew}
          className="w-full md:w-auto bg-white text-black hover:bg-white/90 px-6 py-3 md:py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-white/10 flex-shrink-0"
        >
          + Add Booking
        </button>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="bg-primary/20 border border-primary/30 rounded-xl p-3 mb-4 flex flex-wrap gap-2 items-center justify-between text-sm animate-fade-in-up">
          <span className="font-semibold text-white ml-2">
            {selectedIds.size} booking{selectedIds.size > 1 ? 's' : ''} selected
          </span>
          <div className="flex gap-2">
            <button
              onClick={handleBulkComplete}
              disabled={isPending}
              className="bg-white/10 hover:bg-white/20 px-4 py-1.5 rounded-lg text-white transition-all disabled:opacity-50"
            >
              Mark Completed
            </button>
            <button
              onClick={handleExportCsv}
              className="bg-white text-black hover:bg-white/90 px-4 py-1.5 rounded-lg font-semibold transition-all"
            >
              Export CSV
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="empty-state">
          {filter ? 'No bookings match your search.' : 'No bookings found. Click "Add Booking" to create one.'}
        </p>
      ) : (
        <>
          {/* Mobile: card list */}
          <ul className="lg:hidden space-y-2.5">
            {paginated.map((r) => {
              const docs = expiringDocs(r)
              return (
                <li
                  key={r.id}
                  className={`rounded-2xl border p-4 transition-colors ${selectedIds.has(r.id) ? 'border-white/30 bg-white/[0.08]' : 'border-white/[0.10] bg-white/[0.04]'}`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.booking_code}`}
                      className="mt-1 w-4 h-4 rounded border-white/20 bg-black/50 text-white focus:ring-1 focus:ring-white shadow-none cursor-pointer shrink-0"
                      checked={selectedIds.has(r.id)}
                      onChange={() => toggleOne(r.id)}
                    />
                    <button type="button" onClick={() => openEdit(r)} className="flex-1 min-w-0 text-left">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-white truncate">{r.customer_name || '—'}</span>
                            {docs.length > 0 && (
                              <span
                                title={`${docs.join(' & ')} expires before the return date`}
                                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 shrink-0"
                              >
                                <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4M12 17h.01"/></svg>
                              </span>
                            )}
                          </div>
                          <div className="text-white/55 text-xs truncate mt-0.5">
                            {r.car_id ? carMap[r.car_id] ?? `Car #${r.car_id}` : '—'}
                          </div>
                        </div>
                        <span className={`shrink-0 text-[10px] font-bold uppercase tracking-widest rounded-full px-2.5 py-1 ${STATUS_COLORS[r.status ?? ''] ?? 'bg-white/10 text-white/40'}`}>
                          {r.status || 'unknown'}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center gap-2 text-xs text-white/75">
                        <span>{shortDate(r.pickup_date)}</span>
                        <span className="text-white/30">→</span>
                        <span>{shortDate(r.return_date)}</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-white/60 bg-white/5 px-2 py-0.5 rounded">{r.booking_code}</span>
                        <span className="text-white font-semibold">
                          {formatMoney(r.total_amount)}
                        </span>
                      </div>
                    </button>
                  </div>
                  <div className="mt-3 pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2">
                    <span className="text-white/45 text-[11px] truncate">{r.customer_phone || r.customer_email || ''}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {r.customer_phone && (
                        <a
                          href={`tel:${r.customer_phone}`}
                          className="px-3 py-1.5 rounded-lg bg-white/5 text-white/75 text-xs font-semibold"
                        >
                          Call
                        </a>
                      )}
                      <button
                        onClick={() => openEdit(r)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 text-white text-xs font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => openDuplicate(r)}
                        title="New booking for the next period with the same customer, car and price"
                        className="px-3 py-1.5 rounded-lg bg-white/5 text-white/75 text-xs font-semibold"
                      >
                        Duplicate
                      </button>
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="px-3 py-1.5 rounded-lg text-white/45 hover:text-red-400 text-xs font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Desktop: table */}
          <div className="data-table hidden lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-widest text-white/55 border-b border-white/[0.10] bg-white/[0.04]">
                  <th className="py-4 pl-6 pr-2 w-10">
                    <input 
                      type="checkbox" 
                      className="rounded border-white/20 bg-black/50 text-white focus:ring-1 focus:ring-white shadow-none cursor-pointer"
                      checked={selectedIds.size > 0 && selectedIds.size === paginated.length}
                      onChange={toggleAll}
                    />
                  </th>
                  <th className="py-4 pr-4">Ref #</th>
                  <th className="py-4 pr-4">Customer</th>
                  <th className="py-4 pr-4">Car</th>
                  <th className="py-4 pr-4">Dates</th>
                  <th className="py-4 pr-4">Total</th>
                  <th className="py-4 pr-4">Status</th>
                  <th className="py-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {paginated.map((r) => (
                  <tr key={r.id} className={`hover:bg-white/5 transition-colors ${selectedIds.has(r.id) ? 'bg-white/5' : ''}`}>
                    <td className="py-4 pl-6 pr-2">
                      <input 
                        type="checkbox" 
                        className="rounded border-white/20 bg-black/50 text-white focus:ring-1 focus:ring-white shadow-none cursor-pointer"
                        checked={selectedIds.has(r.id)}
                        onChange={() => toggleOne(r.id)}
                      />
                    </td>
                    <td className="py-4 pr-4">
                      <span className="font-mono text-xs text-white/70 bg-white/5 px-2 py-0.5 rounded">{r.booking_code}</span>
                    </td>
                    <td className="py-4 pr-4">
                      <div className="flex items-center gap-1.5">
                        <div className="font-semibold text-white tracking-wide">{r.customer_name || '—'}</div>
                        {expiringDocs(r).length > 0 && (
                          <span
                            title={`${expiringDocs(r).join(' & ')} expires before the return date`}
                            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 shrink-0"
                          >
                            <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4M12 17h.01"/></svg>
                          </span>
                        )}
                      </div>
                      <div className="text-white/55 text-[11px] mt-0.5">{r.customer_email || r.customer_phone}</div>
                    </td>
                    <td className="py-4 pr-4 text-white/80 font-medium">
                      {r.car_id ? carMap[r.car_id] ?? `Car #${r.car_id}` : '—'}
                    </td>
                    <td className="py-4 pr-4 text-white/70 text-xs">
                      <div><span className="text-white/45">Pick:</span> {formatDate(r.pickup_date)}</div>
                      <div className="mt-0.5"><span className="text-white/45">Ret:</span> {formatDate(r.return_date)}</div>
                    </td>
                    <td className="py-4 pr-4 text-white font-medium">
                      {formatMoney(r.total_amount)}
                    </td>
                    <td className="py-4 pr-4">
                      <span className={`text-[10px] font-bold uppercase tracking-widest rounded-full px-2.5 py-1 ${STATUS_COLORS[r.status ?? ''] ?? 'bg-white/10 text-white/40'}`}>
                        {r.status || 'unknown'}
                      </span>
                    </td>
                    <td className="py-4 pr-6 text-right space-x-3">
                      <button
                        onClick={() => openEdit(r)}
                        className="text-white/65 hover:text-white transition-colors text-xs font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => openDuplicate(r)}
                        title="New booking for the next period with the same customer, car and price"
                        className="text-white/65 hover:text-white transition-colors text-xs font-semibold"
                      >
                        Duplicate
                      </button>
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="text-white/45 hover:text-red-400 transition-colors text-xs font-semibold"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="mt-4 flex flex-col sm:flex-row gap-3 items-center justify-between px-2 text-sm text-white/60">
              <div>
                Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg disabled:opacity-30 transition-colors"
                >
                  Previous
                </button>
                <div className="px-3 py-1.5 bg-white/5 rounded-lg text-white font-medium">
                  {page} / {totalPages}
                </div>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg disabled:opacity-30 transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <BookingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        reservation={editingRes}
        draft={draftRes}
        renewFrom={renewingRes}
        cars={cars}
        rentalExtras={rentalExtras}
        chargePerLevel={chargePerLevel}
        cardSurchargeRate={cardSurchargeRate}
        bookingTaxes={bookingTaxes}
      />
    </div>
  )
}
