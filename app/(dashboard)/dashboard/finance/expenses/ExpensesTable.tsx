'use client'

import { useState, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import type { Transaction, Car } from '@/lib/supabase/types'
import { deleteTransaction, bulkCreateTransactions } from './actions'
import ExpenseModal, { type ConsignmentSplitInfo } from './ExpenseModal'
import { todayISO } from '@/lib/finance/revenue'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { formatDate, formatMoney } from '@/lib/utils/format'
import { categoryName } from '@/lib/expenses/recurring'
import { useToast } from '@/components/ui/Toast'
import { createClient } from '@/lib/supabase/client'
import { RECEIPTS_BUCKET, RECEIPT_SIGNED_URL_TTL } from '@/lib/expenses/receipts'

const PAGE_SIZE = 15

interface Props {
  expenses: Transaction[]
  cars: Car[]
  consignments?: ConsignmentSplitInfo[]
}

export default function ExpensesTable({ expenses, cars, consignments = [] }: Props) {
  const router = useRouter()
  const toast = useToast()
  const [filter, setFilter] = useState('')
  const [isPending, startTransition] = useTransition()
  
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Transaction | null>(null)

  const splitByCar = useMemo(() => new Map(consignments.map((c) => [c.carId, c])), [consignments])

  const carMap = useMemo(() => {
    return Object.fromEntries(cars.map((c) => [c.id, `${carDisplayName(c)}`]))
  }, [cars])

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      const q = filter.toLowerCase()
      return !q || 
             (e.description ?? '').toLowerCase().includes(q) || 
             (e.notes ?? '').toLowerCase().includes(q) || 
             (e.category ?? '').toLowerCase().includes(q) || 
             carMap[e.car_id ?? -1]?.toLowerCase().includes(q)
    })
  }, [expenses, filter, carMap])

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, page])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  function handleDelete(id: string) {
    if (!confirm('Delete this expense record?')) return
    startTransition(async () => {
      const result = await deleteTransaction(id)
      if (result.error) {
        toast.error(result.error)
        return
      }
      router.refresh()
    })
  }

  async function openReceipt(path: string) {
    // Open the tab synchronously so popup blockers allow it, then point it at the signed URL.
    const win = window.open('', '_blank')
    const { data, error } = await createClient().storage.from(RECEIPTS_BUCKET).createSignedUrl(path, RECEIPT_SIGNED_URL_TTL)
    if (error || !data?.signedUrl) {
      win?.close()
      toast.error('Could not open the receipt.')
      return
    }
    if (win) win.location.href = data.signedUrl
    else window.location.href = data.signedUrl
  }

  function openNew() {
    setEditingExpense(null)
    setModalOpen(true)
  }

  function openEdit(e: Transaction) {
    setEditingExpense(e)
    setModalOpen(true)
  }

  async function handleImportCSV(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const text = await file.text()
    const lines = text.split(/\r?\n/).filter(line => line.trim())
    if (lines.length < 2) return

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[^a-z_]/g, ''))
    const records: Omit<Transaction, 'id' | 'tenant_id'>[] = []

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i]
      const fields: string[] = []
      let cur = '', inQ = false
      for (let j = 0; j < line.length; j++) {
        const c = line[j]
        if (c === '"') inQ = !inQ
        else if (c === ',' && !inQ) { fields.push(cur.trim()); cur = '' }
        else cur += c
      }
      fields.push(cur.trim())

      const row: Record<string, string> = {}
      headers.forEach((h, idx) => { row[h] = fields[idx] || '' })

      const rawAmount = parseFloat(row.amount || row.cost || row.total)
      const rawDate = row.date || row.expense_date || ''
      const rawCategory = (row.category || row.type || 'other').toLowerCase()
      const rawDescription = row.description || row.notes || ''

      // Validate amount: must be a finite positive number under $10M
      if (isNaN(rawAmount) || !isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 10_000_000) continue

      // Validate date: must match YYYY-MM-DD
      const dateMatch = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      const date = dateMatch ? rawDate : todayISO()

      // Clamp string lengths
      const category = rawCategory.slice(0, 50)
      const description = rawDescription.slice(0, 500)

      records.push({
        transaction_date: date,
        type: 'expense',
        amount: rawAmount,
        category,
        description,
        payment_method: (row.payment_method || 'other').toLowerCase().slice(0, 50),
        car_id: null
      })
    }

    if (records.length > 0) {
      startTransition(async () => {
        const res = await bulkCreateTransactions(records)
        if (res.error) alert(`Import failed: ${res.error}`)
        else {
          alert(`Successfully imported ${res.count} records!`)
          router.refresh()
        }
      })
    }
    // Reset file input
    e.target.value = ''
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 mb-6 justify-between items-stretch lg:items-center">
        <input
          type="text"
          placeholder="Search expenses…"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value)
            setPage(1)
          }}
          className="w-full lg:max-w-sm dash-input px-4 py-3"
        />
        <div className="flex gap-3 w-full lg:w-auto">
          <input
            type="file"
            id="csv-import"
            accept=".csv"
            onChange={handleImportCSV}
            className="hidden"
          />
          <button
            onClick={() => document.getElementById('csv-import')?.click()}
            disabled={isPending}
            className="flex-1 md:flex-none bg-white/5 text-white hover:bg-white/10 px-6 py-3 rounded-xl text-sm font-semibold border border-white/10 transition-all disabled:opacity-50"
          >
            {isPending ? 'Importing...' : 'Import CSV'}
          </button>
          <button
            onClick={openNew}
            className="flex-1 md:flex-none bg-white text-black hover:bg-white/90 px-6 py-3 rounded-xl text-sm font-bold transition-all shadow-lg shadow-white/10"
          >
            + Log Expense
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="empty-state">
          {filter ? 'No records match your search.' : 'No expenses found.'}
        </p>
      ) : (
        <>
          <div className="data-table">
            <table className="m-cards w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-widest text-white/55 border-b border-white/[0.10] bg-white/[0.04]">
                  <th className="py-4 pl-6 pr-4">Date</th>
                  <th className="py-4 pr-4">Category</th>
                  <th className="py-4 pr-4">Description</th>
                  <th className="py-4 pr-4">Associated Car</th>
                  <th className="py-4 pr-4">Amount</th>
                  <th className="py-4 pr-4">Receipt</th>
                  <th className="py-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {paginated.map((e) => (
                  <tr key={e.id} className="hover:bg-white/5 transition-colors">
                    <td data-label="Date" className="py-4 pl-6 pr-4 text-white/80 font-medium whitespace-nowrap">
                      {formatDate(e.transaction_date)}
                    </td>
                    <td data-label="Category" className="py-4 pr-4">
                      <span className="text-[10px] uppercase tracking-widest font-bold px-2.5 py-1 rounded-lg bg-white/[0.08] border border-white/[0.10] text-white/70">
                        {categoryName(e.category)}
                      </span>
                    </td>
                    <td data-primary className="py-4 pr-4 text-white/80">
                      {e.description || '—'}
                      {e.notes && <div className="mt-0.5 text-xs text-white/45 italic whitespace-pre-line">{e.notes}</div>}
                    </td>
                    <td data-label="Car" className="py-4 pr-4 text-white/60 text-xs">
                      {e.car_id ? carMap[e.car_id] ?? `Car #${e.car_id}` : '—'}
                    </td>
                    <td data-badge className="py-4 pr-4 text-white font-medium">
                      {formatMoney(e.amount)}
                      {e.car_id != null && splitByCar.has(e.car_id) && (
                        <OwnerPctBadge
                          custom={e.owner_expense_percentage != null}
                          pct={e.owner_expense_percentage != null ? Number(e.owner_expense_percentage) : splitByCar.get(e.car_id)!.expensePct}
                        />
                      )}
                    </td>
                    <td data-label="Receipt" className="py-4 pr-4 text-xs">
                      {e.receipt_path ? (
                        <button
                          onClick={() => openReceipt(e.receipt_path as string)}
                          className="text-white/70 hover:text-white font-semibold"
                        >
                          📎 View
                        </button>
                      ) : (
                        <span className="text-white/30">—</span>
                      )}
                    </td>
                    <td data-actions className="py-4 pr-6 text-right space-x-3">
                      <button
                        onClick={() => openEdit(e)}
                        className="text-white/65 hover:text-white transition-colors text-xs font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(e.id)}
                        disabled={isPending}
                        className="text-white/45 hover:text-red-400 transition-colors text-xs font-semibold disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex flex-col sm:flex-row gap-3 items-center justify-between px-2 text-sm text-white/50">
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

      <ExpenseModal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        expense={editingExpense}
        cars={cars}
        consignments={consignments}
      />
    </div>
  )
}

function OwnerPctBadge({ pct, custom }: { pct: number; custom: boolean }) {
  return (
    <div
      className={`text-[10px] font-semibold mt-0.5 ${custom ? 'text-amber-300/80' : 'text-white/40'}`}
      title={custom ? 'Custom owner % for this expense' : "Consignment's general expense %"}
    >
      Owner {pct}%{custom ? ' · custom' : ''}
    </div>
  )
}
