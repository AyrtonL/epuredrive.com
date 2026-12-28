'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { SETUP_REASONS } from '@/lib/tenant/onboarding'
import { submitSetupFeedback } from './actions'

interface Props {
  token: string
  source: string
  initialReason: string
}

/**
 * The email links only open this page; nothing is saved until the person
 * presses Send. Mail scanners open every link in an email, so saving on
 * page load would record answers nobody gave.
 */
export default function SetupFeedbackForm({ token, source, initialReason }: Props) {
  const [reason, setReason] = useState(initialReason)
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [isPending, startTransition] = useTransition()

  if (sent) {
    return (
      <div className="glass border border-emerald-500/20 rounded-3xl p-8 text-center space-y-3">
        <h2 className="text-xl font-bold text-white">Thanks, that helps a lot.</h2>
        <p className="text-sm text-charcoal">
          We read every answer. If you want a hand setting up, just reply to our email and we will help.
        </p>
        <Link href="/dashboard/fleet?new=1" className="inline-block mt-2 text-sm text-amber-400 hover:text-amber-300">
          Go to my dashboard
        </Link>
      </div>
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await submitSetupFeedback({ token, reason, source, comment })
      if (res.error) setError(res.error)
      else setSent(true)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="glass border border-white/10 rounded-3xl p-6 md:p-8 space-y-6">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-white mb-3">What&apos;s holding you back?</legend>
        {SETUP_REASONS.map((r) => (
          <label
            key={r.key}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-colors ${
              reason === r.key ? 'border-amber-400/50 bg-amber-400/[0.06]' : 'border-white/10 hover:border-white/25'
            }`}
          >
            <input
              type="radio"
              name="reason"
              value={r.key}
              checked={reason === r.key}
              onChange={() => setReason(r.key)}
              className="accent-amber-400"
            />
            <span className="text-sm text-white/85">{r.label}</span>
          </label>
        ))}
      </fieldset>
      <div className="space-y-2">
        <label htmlFor="setup-feedback-comment" className="text-sm text-white/70">
          Anything else? (optional)
        </label>
        <textarea
          id="setup-feedback-comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={2000}
          rows={4}
          placeholder="For example, the feature you need or where you got stuck."
          className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white outline-none focus:ring-1 focus:ring-amber-400/30"
        />
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <button
        type="submit"
        disabled={isPending || !reason}
        className="bg-amber-400 text-black px-8 py-3 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-amber-300 transition-all disabled:opacity-40"
      >
        {isPending ? 'Sending...' : 'Send'}
      </button>
    </form>
  )
}
