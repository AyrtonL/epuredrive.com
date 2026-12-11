'use client'

import { useRouter } from 'next/navigation'
import { DASH_LANG_COOKIE, type DashLang } from '@/lib/i18n/dashboard'
import type { GeneralText } from '@/lib/i18n/settings-general'

/** Picks the dashboard language (same cookie as the switch in the account menu). */
export default function LanguageSetting({ lang, t }: { lang: DashLang; t: GeneralText }) {
  const router = useRouter()

  function choose(next: DashLang) {
    if (next === lang) return
    document.cookie = `${DASH_LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
    router.refresh()
  }

  const options: { id: DashLang; label: string }[] = [
    { id: 'es', label: t.spanish },
    { id: 'en', label: t.english },
  ]

  return (
    <div className="glass border border-white/10 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h3 className="text-white font-bold text-sm">{t.languageTitle}</h3>
        <p className="text-white/40 text-xs mt-1 max-w-md">{t.languageHint}</p>
      </div>
      <div role="radiogroup" aria-label={t.languageTitle} className="flex gap-1 p-1 bg-white/[0.03] border border-white/[0.06] rounded-2xl w-fit shrink-0">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={lang === o.id}
            onClick={() => choose(o.id)}
            className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
              lang === o.id ? 'bg-white text-black' : 'text-white/55 hover:text-white'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
