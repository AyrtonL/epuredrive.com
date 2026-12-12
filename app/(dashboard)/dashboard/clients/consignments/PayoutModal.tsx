'use client'

import { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { ConsignmentOwner } from '@/lib/supabase/types'
import { recordOwnerPayout } from './actions'
import ModalPortal from '@/components/ui/ModalPortal'
import DatePicker from '@/components/ui/DatePicker'
import { formatMoney } from '@/lib/utils/format'

interface Props {
  isOpen: boolean
  onClose: () => void
  owner: ConsignmentOwner | null
  /** What is still owed to this owner, used to prefill the amount. */
  owed: number
}

const inputCls =
  'w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white'
const labelCls = 'text-[11px] font-bold text-white/50 uppercase tracking-widest'

/** Today in the browser's own time zone, as YYYY-MM-DD. */
function localToday(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** The month before today, as YYYY-MM (payouts usually cover last month). */
function lastMonth(): string {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function PayoutModal({ isOpen, onClose, owner, owed }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [paidOn, setPaidOn] = useState('')
  const [period, setPeriod] = useState('')
  const [method, setMethod] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setAmount(owed > 0 ? owed.toFixed(2) : '')
    setPaidOn(localToday())
    setPeriod(lastMonth())
    setMethod('')
    setNote('')
    setError(null)
  }, [isOpen, owed])

  if (!isOpen || !owner) return null

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!owner) return
    startTransition(async () => {
      const res = await recordOwnerPayout({
        owner_id: owner.id,
        amount,
        paid_on: paidOn,
        period_month: period || null,
        method,
        note,
      })
      if (res.error) setError(res.error)
      else { router.refresh(); onClose() }
    })
  }

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
        <div className="glass w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-sm:bg-none max-sm:bg-[#0d0d0d] border border-white/10 shadow-2xl overflow-hidden animate-fade-in-up mt-auto sm:my-auto">
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/5">
            <h3 className="text-lg font-bold text-white">Record payout to {owner.name}</h3>
            <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">✕</button>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && <div className="p-3 bg-red-500/20 text-red-300 rounded-xl text-sm border border-red-500/30">{error}</div>}

            <p className="text-xs text-white/50">
              Log a payment you already made to this owner, by Zelle, check or any other way. This doesn&apos;t send money.
              {owed > 0 ? ` Still owed: ${formatMoney(owed)}.` : ''}
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>Amount paid</label>
                <input type="number" min="0.01" step="0.01" required inputMode="decimal" value={amount}
                  onChange={e => setAmount(e.target.value)} className={inputCls} placeholder="0.00" />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>Paid on</label>
                <DatePicker value={paidOn} onChange={setPaidOn} className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className={labelCls}>For month (optional)</label>
                <input type="month" value={period} onChange={e => setPeriod(e.target.value)} className={inputCls} />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>Method (optional)</label>
                <input type="text" list="payout-methods" maxLength={60} value={method}
                  onChange={e => setMethod(e.target.value)} className={inputCls} placeholder="Zelle" />
                <datalist id="payout-methods">
                  <option value="Zelle" /><option value="Bank transfer" /><option value="Check" /><option value="Cash" /><option value="Venmo" />
                </datalist>
              </div>
            </div>

            <div className="space-y-1">
              <label className={labelCls}>Note (optional)</label>
              <textarea rows={2} maxLength={500} value={note} onChange={e => setNote(e.target.value)}
                className={`${inputCls} resize-none`} />
              <p className="text-[11px] text-white/40">If the owner portal is on, the owner sees this payment with its note.</p>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
              <button type="button" onClick={onClose} className="bg-white/5 hover:bg-white/10 text-white/80 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all">Cancel</button>
              <button type="submit" disabled={isPending} className="bg-white text-black hover:bg-white/90 px-6 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-50">
                {isPending ? 'Saving...' : 'Save payout'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  )
}
