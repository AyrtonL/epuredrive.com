'use client'

import { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { ConsignmentOwner } from '@/lib/supabase/types'
import { emailOwnerPortalLink, newOwnerPortalLink, setOwnerPortal, setOwnerPortalLang } from './actions'
import ModalPortal from '@/components/ui/ModalPortal'

interface Props {
  isOpen: boolean
  onClose: () => void
  owner: ConsignmentOwner | null
  /** The owner's current link, when the portal is on. Built on the server. */
  link: string | null
  /** Whether the tenant's plan includes the owner portal. */
  allowed: boolean
}

const labelCls = 'text-[11px] font-bold text-white/50 uppercase tracking-widest'
const softBtn =
  'bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50'

export default function PortalModal({ isOpen, onClose, owner, link: initialLink, allowed }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [enabled, setEnabled] = useState(false)
  const [showExpenses, setShowExpenses] = useState(true)
  const [link, setLink] = useState<string | null>(null)
  // Portal + email language. '' = follow the owner's phone / browser.
  const [lang, setLang] = useState<'' | 'en' | 'es'>('')
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  useEffect(() => {
    setEnabled(!!owner?.portal_enabled)
    setShowExpenses(owner?.portal_show_expenses !== false)
    setLang(owner?.portal_lang === 'en' || owner?.portal_lang === 'es' ? owner.portal_lang : '')
    setLink(initialLink)
    setMessage(null)
  }, [owner, initialLink, isOpen])

  if (!isOpen || !owner) return null
  const ownerId = owner.id

  function save(next: { enabled: boolean; showExpenses: boolean }) {
    setEnabled(next.enabled)
    setShowExpenses(next.showExpenses)
    setMessage(null)
    startTransition(async () => {
      const res = await setOwnerPortal(ownerId, next)
      if (res.error) {
        setMessage({ text: res.error, error: true })
        setEnabled(!!owner?.portal_enabled)
        setShowExpenses(owner?.portal_show_expenses !== false)
        return
      }
      setLink(res.link ?? null)
      router.refresh()
    })
  }

  function saveLang(next: '' | 'en' | 'es') {
    const previous = lang
    setLang(next)
    setMessage(null)
    startTransition(async () => {
      const res = await setOwnerPortalLang(ownerId, next || null)
      if (res.error) {
        setLang(previous)
        setMessage({ text: res.error, error: true })
        return
      }
      router.refresh()
    })
  }

  function copy() {
    if (!link) return
    navigator.clipboard.writeText(link).then(
      () => setMessage({ text: 'Link copied.', error: false }),
      () => setMessage({ text: 'Could not copy. Select the link and copy it yourself.', error: true }),
    )
  }

  function email() {
    setMessage(null)
    startTransition(async () => {
      const res = await emailOwnerPortalLink(ownerId, lang || 'en')
      if (res.link) setLink(res.link)
      setMessage(res.error ? { text: res.error, error: true } : { text: `Sent to ${owner?.email}.`, error: false })
    })
  }

  function regenerate() {
    if (!confirm(`Make a new link for ${owner?.name}? The current link stops working right away.`)) return
    setMessage(null)
    startTransition(async () => {
      const res = await newOwnerPortalLink(ownerId)
      if (res.error) return setMessage({ text: res.error, error: true })
      setLink(res.link ?? null)
      setMessage({ text: 'New link ready. The old one no longer works.', error: false })
      router.refresh()
    })
  }

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
        <div className="glass w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-sm:bg-none max-sm:bg-[#0d0d0d] border border-white/10 shadow-2xl overflow-hidden animate-fade-in-up mt-auto sm:my-auto">
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/5">
            <h3 className="text-lg font-bold text-white">Owner Portal · {owner.name}</h3>
            <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">✕</button>
          </div>

          <div className="p-6 space-y-5">
            <p className="text-sm text-white/60">
              A private, read-only page where {owner.name} sees what their cars earned, their share and what is still to be
              paid, since the start, this year and month by month. No login: anyone with the link can view it, so share it
              only with the owner. Renter names and contact details are never shown.
            </p>

            {!allowed ? (
              <div className="p-3 bg-amber-500/10 text-amber-300 rounded-xl text-sm border border-amber-500/20">
                The owner portal is part of the Pro plan.
              </div>
            ) : (
              <>
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span>
                    <span className="block text-sm font-semibold text-white">Portal on</span>
                    <span className="block text-xs text-white/40">Turning it off stops the link right away.</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    disabled={isPending}
                    onChange={(e) => save({ enabled: e.target.checked, showExpenses })}
                    className="h-5 w-5 accent-emerald-400"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span>
                    <span className="block text-sm font-semibold text-white">Show expense lines</span>
                    <span className="block text-xs text-white/40">
                      Off shows only the totals. Their share is the same either way.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={showExpenses}
                    disabled={isPending}
                    onChange={(e) => save({ enabled, showExpenses: e.target.checked })}
                    className="h-5 w-5 accent-emerald-400"
                  />
                </label>

                <label className="flex items-center justify-between gap-4">
                  <span>
                    <span className="block text-sm font-semibold text-white">Language</span>
                    <span className="block text-xs text-white/40">
                      The portal and the email use it. The owner can still switch on the page.
                    </span>
                  </span>
                  <select
                    value={lang}
                    disabled={isPending}
                    onChange={(e) => saveLang(e.target.value === 'es' ? 'es' : e.target.value === 'en' ? 'en' : '')}
                    className="bg-white/5 border-none rounded-xl py-2 px-3 text-xs text-white"
                    aria-label="Portal language"
                  >
                    <option value="">Their phone&apos;s language</option>
                    <option value="en">English</option>
                    <option value="es">Español</option>
                  </select>
                </label>

                {enabled && link && (
                  <div className="space-y-3 pt-4 border-t border-white/10">
                    <div className="space-y-1">
                      <div className={labelCls}>Link</div>
                      <input
                        readOnly
                        value={link}
                        onFocus={(e) => e.currentTarget.select()}
                        className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-xs text-white/80 focus:ring-2 focus:ring-white/20"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={copy} className={softBtn}>Copy link</button>
                      <a href={link} target="_blank" rel="noopener noreferrer" className={softBtn}>Open</a>
                      {owner.email ? (
                        <button type="button" onClick={email} disabled={isPending} className={softBtn}>
                          Email to {owner.email}
                          {lang === 'es' ? ' (Español)' : ''}
                        </button>
                      ) : (
                        <span className="text-xs text-white/40">Add an email to this owner to send the link.</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={regenerate}
                      disabled={isPending}
                      className="text-xs text-red-400/80 hover:text-red-300 transition-colors disabled:opacity-50"
                    >
                      Make a new link (the current one stops working)
                    </button>
                  </div>
                )}
              </>
            )}

            {message && (
              <div
                className={`p-3 rounded-xl text-sm border ${
                  message.error ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                }`}
              >
                {message.text}
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-white/10">
              <button type="button" onClick={onClose} className="bg-white/5 hover:bg-white/10 text-white/80 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all">
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
