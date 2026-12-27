'use client'

import { useState } from 'react'
import {
  BONZAH_COPY,
  BONZAH_DISCLOSURE,
  BONZAH_FAQ_URL,
  BONZAH_PRODUCTS,
  BONZAH_RESTRICTED_URL,
} from '@/lib/insurance/bonzah'
import { useSiteLang } from '../SiteLang'

interface Props {
  checked: boolean
  onChange: (next: boolean) => void
}

const LINK = 'underline underline-offset-2 text-white/70 hover:text-white'

/**
 * Optional Bonzah coverage (referral). Never ticked by default, never priced
 * here: the renter buys on Bonzah's site. Bonzah's own wording is in English.
 */
export default function BonzahOffer({ checked, onChange }: Props) {
  const { lang } = useSiteLang()
  const t = BONZAH_COPY[lang === 'es' ? 'es' : 'en']
  const [open, setOpen] = useState(false)

  return (
    <div className="rounded-2xl border border-white/10 p-4 space-y-3">
      <div className="text-sm font-semibold text-white">{t.heading}</div>
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-white/30 bg-white/5 shrink-0"
        />
        <span className="text-sm text-white/85">{t.checkbox}</span>
      </label>
      <p className="text-xs text-white/50">{t.hint}</p>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="text-xs font-semibold text-white/70 hover:text-white underline underline-offset-2"
      >
        {open ? t.hideDetails : t.details}
      </button>

      {open && (
        <div className="space-y-4 text-xs text-white/60" lang="en">
          {t.englishOnly && <p className="text-white/45" lang="es">{t.englishOnly}</p>}
          {BONZAH_PRODUCTS.map((p) => (
            <div key={p.code} className="space-y-1">
              <div className="font-semibold text-white/85">{p.name}</div>
              <p>{p.summary}</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {p.points.map((pt) => <li key={pt}>{pt}</li>)}
              </ul>
              <a href={p.flyer} target="_blank" rel="noopener noreferrer" className={LINK} lang={lang}>{t.flyer}</a>
            </div>
          ))}
          <div className="space-y-1.5">
            <div className="font-semibold text-white/85" lang={lang}>{t.disclosureTitle}</div>
            {BONZAH_DISCLOSURE.map((para) => <p key={para.slice(0, 40)}>{para}</p>)}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1" lang={lang}>
            <a href={BONZAH_RESTRICTED_URL} target="_blank" rel="noopener noreferrer" className={LINK}>{t.restricted}</a>
            <a href={BONZAH_FAQ_URL} target="_blank" rel="noopener noreferrer" className={LINK}>{t.faq}</a>
          </div>
        </div>
      )}
    </div>
  )
}
