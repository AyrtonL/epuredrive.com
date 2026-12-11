'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { SITE_LANG_COOKIE, siteDict, type SiteDict, type SiteLang } from '@/lib/i18n/site'

type SiteTheme = 'dark' | 'light'
const Ctx = createContext<{ lang: SiteLang; theme: SiteTheme }>({ lang: 'en', theme: 'dark' })

/** Gives the public site's client components the language and theme the layout picked. */
export function SiteLangProvider({ lang, theme = 'dark', children }: { lang: SiteLang; theme?: SiteTheme; children: ReactNode }) {
  return <Ctx.Provider value={{ lang, theme }}>{children}</Ctx.Provider>
}

export function useSiteLang(): { lang: SiteLang; theme: SiteTheme; t: SiteDict } {
  const { lang, theme } = useContext(Ctx)
  return { lang, theme, t: siteDict(lang) }
}

/** EN/ES switch for the site menu. Remembers the choice for a year. */
export function SiteLangSwitch({ className = '', full = false }: { className?: string; full?: boolean }) {
  const { lang, t } = useSiteLang()
  const next: SiteLang = lang === 'es' ? 'en' : 'es'
  return (
    <button
      type="button"
      lang={next}
      aria-label={t.langSwitchLabel}
      title={t.langSwitchLabel}
      onClick={() => {
        document.cookie = `${SITE_LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
        // A full reload: router.refresh() can serve the cached page in the old language.
        window.location.reload()
      }}
      className={className}
    >
      {full ? t.langSwitch : next.toUpperCase()}
    </button>
  )
}
