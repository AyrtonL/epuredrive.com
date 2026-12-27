'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { Reservation } from '@/lib/supabase/types'
import {
  sendIdentityLink,
  refreshRenterProtection,
  holdDeposit,
  releaseDeposit,
  captureDeposit,
  sendInsuranceLink,
  copyInsuranceLink,
  getInsuranceCardUrl,
  saveBonzahPolicyNumber,
} from './renter-protection-actions'
import { insuranceState } from '@/lib/insurance/shared'

const SECTION_HEADING = 'text-[11px] font-bold text-white/30 uppercase tracking-widest'
const BUTTON = 'px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-widest transition-colors disabled:opacity-50'

const IDENTITY_LABEL: Record<string, { label: string; tone: string }> = {
  verified: { label: 'Verified', tone: 'bg-emerald-500/15 text-emerald-300' },
  processing: { label: 'Checking', tone: 'bg-blue-500/15 text-blue-300' },
  pending: { label: 'Link sent', tone: 'bg-yellow-500/15 text-yellow-300' },
  requires_input: { label: 'Needs retry', tone: 'bg-orange-500/15 text-orange-300' },
  canceled: { label: 'Canceled', tone: 'bg-white/10 text-white/50' },
}

const DEPOSIT_LABEL: Record<string, { label: string; tone: string }> = {
  scheduled: { label: 'Held on pickup day', tone: 'bg-blue-500/15 text-blue-300' },
  held: { label: 'Held', tone: 'bg-emerald-500/15 text-emerald-300' },
  released: { label: 'Released', tone: 'bg-white/10 text-white/60' },
  captured: { label: 'Charged', tone: 'bg-violet-500/15 text-violet-300' },
  expired: { label: 'Expired', tone: 'bg-orange-500/15 text-orange-300' },
  failed: { label: 'Failed', tone: 'bg-red-500/15 text-red-300' },
}

function Badge({ map, value, empty }: { map: Record<string, { label: string; tone: string }>; value: string | null; empty: string }) {
  const entry = value ? map[value] : null
  return (
    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-widest ${entry?.tone ?? 'bg-white/5 text-white/40'}`}>
      {entry?.label ?? empty}
    </span>
  )
}

const INSURANCE_LABEL: Record<string, { label: string; tone: string }> = {
  received: { label: 'On file', tone: 'bg-emerald-500/15 text-emerald-300' },
  expires_early: { label: 'Expires before return', tone: 'bg-orange-500/15 text-orange-300' },
}

const shortDate = (iso: string | null | undefined) =>
  iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'

const money = (n: number | null | undefined) => (n == null ? '' : `$${Number(n).toFixed(2)}`)

export default function RenterProtectionPanel({ reservation }: { reservation: Reservation }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null)
  const [link, setLink] = useState<string | null>(null)
  const [chargeAmount, setChargeAmount] = useState('')
  const [bonzahPolicy, setBonzahPolicy] = useState(reservation.bonzah_policy_number ?? '')
  const showBonzah = !!reservation.bonzah_requested || !!reservation.bonzah_policy_number

  const identityStatus = reservation.identity_status ?? null
  const depositStatus = reservation.deposit_hold_status ?? null
  const hasSavedCard = !!reservation.stripe_payment_method_id
  const heldAmount = reservation.deposit_hold_amount ?? null
  const insurance = insuranceState(reservation)
  const [cardUrl, setCardUrl] = useState<string | null>(null)

  // Is there an insurance card photo from the renter?
  useEffect(() => {
    let alive = true
    getInsuranceCardUrl(reservation.id)
      .then((r) => alive && setCardUrl(r.url))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [reservation.id, reservation.insurance_policy_number])

  // Pull the latest status from Stripe when the booking is opened.
  useEffect(() => {
    if (!reservation.identity_session_id && reservation.deposit_hold_status !== 'held') return
    refreshRenterProtection(reservation.id).then((r) => {
      if (!r.error) router.refresh()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservation.id])

  function run(action: () => Promise<{ error: string | null; message?: string; link?: string }>) {
    setMsg(null)
    startTransition(async () => {
      const r = await action()
      if (r.link) setLink(r.link)
      setMsg(r.error ? { text: r.error, error: true } : r.message ? { text: r.message, error: false } : null)
      router.refresh()
    })
  }

  function onCapture() {
    const amount = parseFloat(chargeAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setMsg({ text: 'Enter the amount to charge.', error: true })
      return
    }
    if (!window.confirm(`Charge $${amount.toFixed(2)} from the renter's deposit? This can't be undone here.`)) return
    run(() => captureDeposit(reservation.id, amount))
  }

  return (
    <div className="space-y-4 border-t border-white/10 pt-6 mt-6">
      <h4 className={SECTION_HEADING}>Renter protection</h4>

      {/* ID verification */}
      <div className="bg-white/5 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white">Driver&apos;s license check</span>
            <Badge map={IDENTITY_LABEL} value={identityStatus} empty="Not requested" />
          </div>
          <p className="text-[11px] text-white/40">License photo and selfie, verified by Stripe Identity.</p>
        </div>
        {identityStatus !== 'verified' && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => sendIdentityLink(reservation.id))}
            className={`${BUTTON} bg-white/10 text-white hover:bg-white/20 shrink-0`}
          >
            {identityStatus ? 'Resend link' : 'Send link'}
          </button>
        )}
      </div>

      {/* Renter's own insurance */}
      <div className="bg-white/5 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white">Renter&apos;s insurance</span>
            <Badge map={INSURANCE_LABEL} value={insurance === 'missing' ? null : insurance} empty="Not received" />
          </div>
          <p className="text-[11px] text-white/40">
            {insurance === 'missing'
              ? 'Send a link: the renter adds their carrier, policy number, expiration and a photo of their insurance card.'
              : `${reservation.insurance_provider} · Policy ${reservation.insurance_policy_number} · Expires ${shortDate(reservation.insurance_expiration_date)}`}
          </p>
          {insurance === 'expires_early' && (
            <p className="text-[11px] text-orange-300">
              The policy ends before the return date ({shortDate(reservation.return_date)}). Ask for the renewed card.
            </p>
          )}
          {cardUrl && (
            <a href={cardUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-violet-400 hover:text-violet-300 underline underline-offset-2">
              View insurance card
            </a>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => copyInsuranceLink(reservation.id))}
            className={`${BUTTON} bg-white/5 text-white/70 hover:bg-white/10`}
          >
            Get link
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => sendInsuranceLink(reservation.id))}
            className={`${BUTTON} bg-white/10 text-white hover:bg-white/20`}
          >
            {insurance === 'missing' ? 'Send link' : 'Ask again'}
          </button>
        </div>
      </div>

      {/* Bonzah coverage (referral): the renter buys it on Bonzah's site */}
      {showBonzah && (
        <div className="bg-white/5 rounded-2xl p-4 space-y-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">Bonzah coverage</span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-widest ${
                  reservation.bonzah_policy_number ? 'bg-emerald-500/15 text-emerald-300' : 'bg-yellow-500/15 text-yellow-300'
                }`}
              >
                {reservation.bonzah_policy_number ? 'Policy received' : 'Renter asked for it'}
              </span>
            </div>
            <p className="text-[11px] text-white/40">
              {reservation.bonzah_policy_number
                ? 'Check this policy in your Bonzah partner portal before you hand over the car.'
                : 'The renter ticked Bonzah coverage when booking. They buy it on Bonzah\u2019s site and send the policy number with the insurance link, or you can type it here.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={bonzahPolicy}
              onChange={(e) => setBonzahPolicy(e.target.value)}
              maxLength={80}
              placeholder="Bonzah policy number"
              className="flex-1 bg-white/5 border-none rounded-lg py-1.5 px-3 text-sm focus:ring-2 focus:ring-white/20 text-white"
            />
            <button
              type="button"
              disabled={isPending || bonzahPolicy.trim() === (reservation.bonzah_policy_number ?? '')}
              onClick={() => run(() => saveBonzahPolicyNumber(reservation.id, bonzahPolicy))}
              className={`${BUTTON} bg-white/10 text-white hover:bg-white/20 shrink-0`}
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* Deposit hold */}
      <div className="bg-white/5 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">Deposit on card</span>
              <Badge map={DEPOSIT_LABEL} value={depositStatus} empty="None" />
              {heldAmount != null && <span className="text-xs text-white/60">{money(heldAmount)}</span>}
            </div>
            <p className="text-[11px] text-white/40">
              {depositStatus === 'captured'
                ? `Charged ${money(reservation.deposit_captured_amount)}.`
                : depositStatus === 'failed' && reservation.deposit_hold_error
                  ? reservation.deposit_hold_error
                  : hasSavedCard
                    ? 'Held on the card the renter paid with. Card holds last about 7 days.'
                    : 'Only for bookings paid online by card.'}
            </p>
          </div>
          {hasSavedCard && depositStatus !== 'held' && depositStatus !== 'captured' && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => run(() => holdDeposit(reservation.id))}
              className={`${BUTTON} bg-white/10 text-white hover:bg-white/20 shrink-0`}
            >
              {depositStatus === 'scheduled' ? 'Hold now' : 'Hold again'}
            </button>
          )}
        </div>

        {depositStatus === 'held' && (
          <div className="flex flex-col md:flex-row md:items-center gap-2 pt-2 border-t border-white/5">
            <button
              type="button"
              disabled={isPending}
              onClick={() => run(() => releaseDeposit(reservation.id))}
              className={`${BUTTON} bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25`}
            >
              Release hold
            </button>
            <div className="flex items-center gap-2 md:ml-auto">
              <span className="text-white/40 text-sm">$</span>
              <input
                type="number"
                min="0.5"
                step="0.01"
                placeholder="Amount"
                value={chargeAmount}
                onChange={(e) => setChargeAmount(e.target.value)}
                className="w-28 bg-white/5 border-none rounded-lg py-1.5 px-3 text-sm focus:ring-2 focus:ring-white/20 text-white"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={onCapture}
                className={`${BUTTON} bg-violet-500/15 text-violet-300 hover:bg-violet-500/25`}
              >
                Charge
              </button>
            </div>
          </div>
        )}
      </div>

      {msg && <p className={`text-xs ${msg.error ? 'text-red-400' : 'text-emerald-400'}`}>{msg.text}</p>}
      {link && (
        <div className="flex items-center gap-2">
          <input readOnly value={link} className="flex-1 bg-white/5 border-none rounded-lg py-1.5 px-3 text-xs text-white/70" />
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(link)}
            className={`${BUTTON} bg-white/10 text-white hover:bg-white/20`}
          >
            Copy
          </button>
        </div>
      )}
    </div>
  )
}
