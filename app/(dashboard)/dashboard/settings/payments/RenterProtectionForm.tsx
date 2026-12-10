'use client'

import { useState, useTransition } from 'react'
import { updateRenterProtection } from '@/app/(dashboard)/dashboard/settings/actions'

interface Props {
  requireIdVerification: boolean
  depositHoldAmount: number | null
  allowed: boolean
  stripeConnected: boolean
}

export default function RenterProtectionForm({ requireIdVerification, depositHoldAmount, allowed, stripeConnected }: Props) {
  const [requireId, setRequireId] = useState(requireIdVerification)
  const [deposit, setDeposit] = useState<string>(depositHoldAmount != null ? String(depositHoldAmount) : '')
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)
  const disabled = !allowed || !stripeConnected

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const parsed = deposit === '' ? null : parseFloat(deposit)
    if (parsed !== null && (isNaN(parsed) || parsed < 0)) {
      setMsg('Error: deposit must be a positive number')
      return
    }
    startTransition(async () => {
      const result = await updateRenterProtection({ require_id_verification: requireId, deposit_hold_amount: parsed })
      setMsg(result.error ? `Error: ${result.error}` : 'Saved')
      setTimeout(() => setMsg(null), 3000)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {!stripeConnected && (
        <p className="text-xs text-white/50">Connect Stripe above to verify renters and hold deposits.</p>
      )}
      {stripeConnected && !allowed && (
        <p className="text-xs text-white/50">
          Included in the Pro plan.{' '}
          <a href="/dashboard/settings/billing" className="text-violet-400 hover:text-violet-300 underline underline-offset-2">See plans</a>
        </p>
      )}

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={requireId}
          disabled={disabled}
          onChange={(e) => setRequireId(e.target.checked)}
          className="mt-1 rounded border-white/20 bg-white/5"
        />
        <span className="space-y-1">
          <span className="block text-sm font-semibold text-white">Verify every online renter&apos;s driver&apos;s license</span>
          <span className="block text-[11px] text-white/40">
            After an online booking, the renter gets an email to photograph their license and take a selfie, checked by
            Stripe Identity. Stripe bills each check to your Stripe account (about $1.50), and Identity must be
            activated in your Stripe dashboard. You can also send the link from any booking.
          </span>
        </span>
      </label>

      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">
          Security deposit held on card
        </label>
        <div className="flex items-center gap-2 max-w-xs">
          <span className="text-white/40 text-sm">$</span>
          <input
            type="number"
            min="0"
            step="1"
            placeholder="500"
            value={deposit}
            disabled={disabled}
            onChange={(e) => setDeposit(e.target.value)}
            className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white disabled:opacity-50"
          />
        </div>
        <p className="text-[11px] text-white/30">
          The card used at online checkout is saved, and this amount is held on pickup day. Release it or charge part of
          it from the booking after the return. Card holds last about 7 days, so longer rentals are held again
          automatically. Leave blank to turn it off.
        </p>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={isPending || disabled}
          className="bg-white/10 hover:bg-white/15 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors disabled:opacity-50"
        >
          {isPending ? 'Saving...' : 'Save'}
        </button>
        {msg && (
          <span className={`text-sm ${msg.startsWith('Error') ? 'text-red-400' : 'text-emerald-400'}`}>{msg}</span>
        )}
      </div>
    </form>
  )
}
