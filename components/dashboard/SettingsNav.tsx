'use client'

// Tabs across the top of every settings page. Settings used to take 11 links
// in the side menu; now the menu has one "Settings" link and the sections live here.

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { activeHref } from '@/lib/navigation/active-nav'
import { canAccessPath } from '@/lib/navigation/role-access'
import { SETTINGS_SECTIONS, flagHiddenLabels } from '@/lib/navigation/dashboard-nav'
import { SHELL_TEXT, navLabel } from '@/lib/i18n/dashboard'
import { useDashboard } from './DashboardContext'

const SETTINGS_HREFS = SETTINGS_SECTIONS.map((s) => s.href)

export default function SettingsNav() {
  const pathname = usePathname()
  const { lang, role, featureFlags } = useDashboard()
  const hidden = new Set(flagHiddenLabels(featureFlags))
  const sections = SETTINGS_SECTIONS.filter((s) => !hidden.has(s.label) && canAccessPath(role, s.href))
  const current = activeHref(pathname, SETTINGS_HREFS)

  return (
    <nav aria-label={SHELL_TEXT[lang].settingsNav} className="max-w-5xl mx-auto mb-8">
      <ul className="flex gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
        {sections.map((s) => {
          const active = current === s.href
          return (
            <li key={s.href} className="shrink-0">
              <Link
                href={s.href}
                aria-current={active ? 'page' : undefined}
                className={`block px-3.5 py-2 rounded-xl text-[13px] font-medium whitespace-nowrap border transition-colors ${
                  active
                    ? 'bg-white text-black border-white'
                    : 'text-white/65 border-white/[0.08] hover:text-white hover:border-white/20 hover:bg-white/[0.04]'
                }`}
              >
                {navLabel(s.label, lang)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
