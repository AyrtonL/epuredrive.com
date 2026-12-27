'use client'

import { useState, useTransition } from 'react'
import { updateBonzah } from '@/app/(dashboard)/dashboard/settings/actions'

interface Props {
  enabled: boolean
  url: string | null
}

/** Turn Bonzah coverage (referral) on or off for the booking site. */
export default function BonzahForm({ enabled, url }: Props) {
  const [on, setOn] = useState(enabled)
  const [link, setLink] = useState(url ?? '')
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const result = await updateBonzah({ bonzah_enabled: on, bonzah_url: link.trim() || null })
      setMsg(result.error ? `Error: ${result.error}` : 'Saved')
      setTimeout(() => setMsg(null), 3000)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          className="mt-1 rounded border-white/20 bg-white/5"
        />
        <span className="space-y-1">
          <span className="block text-sm font-semibold text-white">Offer Bonzah coverage on my booking site</span>
          <span className="block text-[11px] text-white/40">
            Renters see an optional, unticked choice for rental coverage from Bonzah, with Bonzah&apos;s product
            descriptions and disclosure. They buy it on Bonzah&apos;s site at Bonzah&apos;s prices; nothing is added to
            your booking total. Their policy number shows on the booking, and you check it in your Bonzah partner
            portal before pickup. Turn this on only once Bonzah has approved you as a partner.
          </span>
        </span>
      </label>

      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Your Bonzah link</label>
        <input
          type="url"
          placeholder="https://bonzah.com"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          className="w-full max-w-md bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
        />
        <p className="text-[11px] text-white/30">
          The link Bonzah gave you for your renters, so purchases count for your account. It must be on bonzah.com.
          Leave blank to send renters to bonzah.com.
        </p>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={isPending}
          className="bg-white/10 hover:bg-white/15 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors disabled:opacity-50"
        >
          {isPending ? 'Saving...' : 'Save'}
        </button>
        {msg && <span className={`text-sm ${msg.startsWith('Error') ? 'text-red-400' : 'text-emerald-400'}`}>{msg}</span>}
      </div>
    </form>
  )
}
