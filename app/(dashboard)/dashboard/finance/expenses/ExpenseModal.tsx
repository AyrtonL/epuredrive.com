'use client'

import { useState, useTransition, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { Transaction, Car } from '@/lib/supabase/types'
import { createTransaction, updateTransaction, getExpenseReminder, saveExpenseReminder } from './actions'
import { REMINDER_CATEGORIES, hasReminder, type ExpenseReminderInput } from '@/lib/maintenance/expense-reminder'
import ModalPortal from '@/components/ui/ModalPortal'
import DatePicker from '@/components/ui/DatePicker'
import { todayISO } from '@/lib/finance/revenue'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { createClient } from '@/lib/supabase/client'
import { RECEIPTS_BUCKET } from '@/lib/expenses/receipts'
import ReceiptUploader from './ReceiptUploader'
import PercentPicker from '@/components/ui/PercentPicker'

/** What the expense form needs to know about a consigned car. */
export interface ConsignmentSplitInfo {
  carId: number
  ownerName: string | null
  /** The consignment's general owner share of expenses (%) */
  expensePct: number
}

interface Props {
  isOpen: boolean
  onClose: () => void
  expense?: Transaction | null
  cars: Car[]
  consignments?: ConsignmentSplitInfo[]
}

export default function ExpenseModal({ isOpen, onClose, expense, cars, consignments = [] }: Props) {
  const [isPending, startTransition] = useTransition()
  const [errorStr, setErrorStr] = useState<string | null>(null)
  const router = useRouter()
  
  const [formData, setFormData] = useState<Partial<Transaction>>({})
  // Optional next-service reminder for maintenance and repair expenses on a car.
  const emptyReminder: ExpenseReminderInput = { mileage: null, next_service_date: null, next_service_mileage: null }
  const [reminder, setReminder] = useState<ExpenseReminderInput>(emptyReminder)
  const [reminderLoaded, setReminderLoaded] = useState(true)
  // Receipts uploaded while the modal is open; discarded if it closes unsaved.
  const sessionUploads = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (expense) {
      setFormData(expense)
    } else {
      setFormData({
        transaction_date: todayISO(),
        type: 'expense',
        category: 'maintenance',
        payment_method: 'cash',
      })
    }
    setErrorStr(null)
    sessionUploads.current = new Set()
    setReminder({ mileage: null, next_service_date: null, next_service_mileage: null })

    let cancelled = false
    if (isOpen && expense?.id) {
      setReminderLoaded(false)
      getExpenseReminder(expense.id)
        .then((r) => {
          if (!cancelled && r) setReminder(r)
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setReminderLoaded(true)
        })
    } else {
      setReminderLoaded(true)
    }
    return () => {
      cancelled = true
    }
  }, [expense, isOpen])

  if (!isOpen) return null

  function handleCancel() {
    const orphaned = Array.from(sessionUploads.current)
    sessionUploads.current = new Set()
    if (orphaned.length > 0) {
      createClient().storage.from(RECEIPTS_BUCKET).remove(orphaned).catch(() => {})
    }
    onClose()
  }

  const isEditing = !!expense
  const consigned = formData.car_id != null ? consignments.find((c) => c.carId === Number(formData.car_id)) : undefined
  const showReminder = REMINDER_CATEGORIES.has(formData.category || 'maintenance') && formData.car_id != null && String(formData.car_id) !== ''
  const ownerPctNow = formData.owner_expense_percentage != null ? Number(formData.owner_expense_percentage) : consigned?.expensePct ?? 0

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorStr(null)

    if (!formData.transaction_date || !formData.amount) {
      setErrorStr('Date and Amount are required.')
      return
    }

    const dataToSubmit: Omit<Transaction, 'id' | 'tenant_id'> = {
      transaction_date: formData.transaction_date,
      type: 'expense',
      category: formData.category || 'maintenance',
      description: formData.description || null,
      notes: formData.notes?.trim() || null,
      amount: Number(formData.amount) || null,
      payment_method: formData.payment_method || 'cash',
      car_id: formData.car_id ? Number(formData.car_id) : null,
      receipt_path: formData.receipt_path || null,
      // Only meaningful on a consigned car; cleared otherwise.
      owner_expense_percentage: consigned && formData.owner_expense_percentage != null ? Number(formData.owner_expense_percentage) : null,
    }

    startTransition(async () => {
      let result: { error: string | null; id?: string | null }
      if (isEditing && expense?.id) {
        result = await updateTransaction(expense.id, dataToSubmit)
      } else {
        result = await createTransaction(dataToSubmit as any)
      }

      if (result.error) {
        setErrorStr(result.error)
        return
      }

      // Save, change or clear the next-service reminder. An edit always syncs,
      // so clearing the fields or changing the category removes an old reminder.
      const expenseId = isEditing ? expense?.id : result.id
      const reminderToSave = showReminder ? reminder : emptyReminder
      if (expenseId && reminderLoaded && (isEditing || hasReminder(reminderToSave))) {
        const r = await saveExpenseReminder(expenseId, reminderToSave)
        if (r.error) {
          setErrorStr(`Expense saved, but the next service did not save: ${r.error}`)
          router.refresh()
          return
        }
      }

      sessionUploads.current = new Set()
      router.refresh()
      onClose()
    })
  }

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="glass w-full max-w-xl rounded-t-3xl sm:rounded-3xl max-sm:bg-none max-sm:bg-[#0d0d0d] border border-white/10 shadow-2xl overflow-hidden animate-fade-in-up mt-auto sm:my-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/5">
          <h3 className="text-lg font-bold text-white tracking-wide">
            {isEditing ? 'Edit Expense' : 'Log New Expense'}
          </h3>
          <button 
            onClick={handleCancel}
            className="text-white/40 hover:text-white transition-colors p-1"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
          {errorStr && (
            <div className="p-4 bg-red-500/20 text-red-300 rounded-xl text-sm border border-red-500/30">
              {errorStr}
            </div>
          )}

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Date</label>
                <DatePicker
                  value={formData.transaction_date || ''}
                  onChange={(v) => setFormData({...formData, transaction_date: v})}
                  clearable={false}
                  className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Amount ($)</label>
                <input 
                  type="number" step="0.01" required
                  value={formData.amount || ''} 
                  onChange={e => setFormData({...formData, amount: Number(e.target.value)})}
                  className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white" 
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Category</label>
                <select 
                  value={formData.category || 'maintenance'} 
                  onChange={e => setFormData({...formData, category: e.target.value})}
                  className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                >
                  <optgroup label="Vehicle" className="bg-[#0d0d0d]">
                    <option value="maintenance" className="bg-[#0d0d0d]">🔧 Maintenance</option>
                    <option value="cleaning" className="bg-[#0d0d0d]">🧹 Cleaning / Detailing</option>
                    <option value="fuel" className="bg-[#0d0d0d]">⛽ Fuel</option>
                    <option value="insurance" className="bg-[#0d0d0d]">🛡️ Insurance</option>
                    <option value="registration" className="bg-[#0d0d0d]">📋 Registration / Tags</option>
                    <option value="toll" className="bg-[#0d0d0d]">🛣️ Toll / Sunpass</option>
                    <option value="repair" className="bg-[#0d0d0d]">👨‍🔧 Repair</option>
                    <option value="car_rental" className="bg-[#0d0d0d]">🚙 Car rented from others</option>
                  </optgroup>
                  <optgroup label="Company" className="bg-[#0d0d0d]">
                    <option value="software" className="bg-[#0d0d0d]">💻 Software / Subscriptions</option>
                    <option value="marketing" className="bg-[#0d0d0d]">📣 Marketing</option>
                    <option value="office" className="bg-[#0d0d0d]">🏢 Office & Admin</option>
                    <option value="banking" className="bg-[#0d0d0d]">💳 Banking & Fees</option>
                    <option value="tax" className="bg-[#0d0d0d]">📁 Tax & Accounting</option>
                    <option value="salary" className="bg-[#0d0d0d]">👤 Salary / Labor</option>
                    <option value="parking" className="bg-[#0d0d0d]">🅿️ Parking</option>
                    <option value="other" className="bg-[#0d0d0d]">📦 Other</option>
                  </optgroup>
                </select>
                {['maintenance', 'repair'].includes(formData.category || 'maintenance') && (
                  <p className="text-[11px] text-white/45 pt-1">Also shows on the Maintenance page and counts in its total.</p>
                )}
              </div>
              
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Payment Method</label>
                <select
                  value={formData.payment_method || 'cash'}
                  onChange={e => setFormData({...formData, payment_method: e.target.value})}
                  className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                >
                  <option value="cash" className="bg-[#0d0d0d]">Cash</option>
                  <option value="stripe" className="bg-[#0d0d0d]">Card (Stripe)</option>
                  <option value="bank_transfer" className="bg-[#0d0d0d]">Bank Transfer</option>
                  <option value="other" className="bg-[#0d0d0d]">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Associated Car (Optional)</label>
                <select
                  value={formData.car_id || ''}
                  onChange={e => setFormData({...formData, car_id: e.target.value ? Number(e.target.value) : undefined})}
                  className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                >
                  <option value="" className="bg-[#0d0d0d]">-- General / No Car --</option>
                  {cars.map(c => (
                    <option key={c.id} value={c.id} className="bg-[#0d0d0d]">
                      {carDisplayName(c)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {consigned && (
              <div className="space-y-1 p-4 rounded-2xl bg-amber-400/[0.06] border border-amber-400/20">
                <label className="text-[11px] font-bold text-amber-200/80 uppercase tracking-widest">
                  Owner pays{consigned.ownerName ? ` (${consigned.ownerName})` : ''}
                </label>
                <PercentPicker
                  value={formData.owner_expense_percentage}
                  onChange={(v) => setFormData((prev) => ({ ...prev, owner_expense_percentage: v }))}
                  defaultLabel={`Contract default (${consigned.expensePct}%)`}
                  className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                />
                <p className="text-[11px] text-white/45">
                  Consigned car: the owner&apos;s share of this expense comes out of their payout.
                  {formData.amount ? ` Owner pays $${(((Number(formData.amount) || 0) * ownerPctNow) / 100).toFixed(2)}.` : ''}
                </p>
              </div>
            )}


            {showReminder && (
              <div className="space-y-3 p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                <div>
                  <p className="text-[11px] font-bold text-white/60 uppercase tracking-widest">Next service (optional)</p>
                  <p className="text-[11px] text-white/45 pt-1">Fill this in to get a reminder on the Maintenance page and by email.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Mileage now</label>
                    <input
                      type="number" min={0} step={1} inputMode="numeric" placeholder="e.g. 95,000"
                      value={reminder.mileage ?? ''}
                      onChange={(e) => setReminder((r) => ({ ...r, mileage: e.target.value === '' ? null : Number(e.target.value) }))}
                      className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Next date</label>
                    <DatePicker
                      value={reminder.next_service_date || ''}
                      onChange={(v) => setReminder((r) => ({ ...r, next_service_date: v || null }))}
                      className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Next at (mi)</label>
                    <input
                      type="number" min={0} step={1} inputMode="numeric" placeholder="e.g. 100,000"
                      value={reminder.next_service_mileage ?? ''}
                      onChange={(e) => setReminder((r) => ({ ...r, next_service_mileage: e.target.value === '' ? null : Number(e.target.value) }))}
                      className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Description</label>
              <textarea 
                required placeholder="e.g. Monthly parking fee" rows={2}
                value={formData.description || ''} 
                onChange={e => setFormData({...formData, description: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white resize-none" 
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Notes (optional)</label>
              <textarea
                placeholder="e.g. Approved by the owner on the phone" rows={2} maxLength={1000}
                value={formData.notes || ''}
                onChange={e => setFormData({...formData, notes: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white resize-none"
              />
              {consigned && (
                <p className="text-[11px] text-white/45">The owner sees this note in their portal.</p>
              )}
            </div>

            <ReceiptUploader
              path={formData.receipt_path ?? null}
              onChange={(p) => setFormData((prev) => ({ ...prev, receipt_path: p }))}
              sessionUploads={sessionUploads}
            />
          </div>

          <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-white/10">
            <button 
              type="button" 
              onClick={handleCancel}
              className="bg-white/5 text-white/80 hover:bg-white/10 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={isPending}
              className="bg-white text-black hover:bg-white/90 px-6 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-50"
            >
              {isPending ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  )
}
