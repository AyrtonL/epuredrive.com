// components/dashboard/Sidebar.tsx
'use client'

import IntentLink from './IntentLink'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ICONS, IconChevron, IconGlobe, IconLogout, IconPlus } from './icons'
import { activeHref } from '@/lib/navigation/active-nav'
import { canAccessPath } from '@/lib/navigation/role-access'
import {
  ADMIN_NAV,
  ALL_NAV_HREFS,
  NAV_SECTIONS,
  flagHiddenLabels,
  isGroup,
  type NavEntry,
  type NavItem,
  type NavSection,
} from '@/lib/navigation/dashboard-nav'
import { DASH_LANG_COOKIE, SHELL_TEXT, navLabel, type DashLang } from '@/lib/i18n/dashboard'

interface Props {
  email: string
  role: string | null
  name?: string | null
  tenantName?: string | null
  tenantLogoUrl?: string | null
  featureFlags?: Record<string, boolean>
  lang?: DashLang
}

/** The four daily screens in the phone's bottom bar; "More" opens the full menu. */
const BOTTOM_TABS: NavItem[] = [
  { label: 'Overview', href: '/dashboard' },
  { label: 'Calendar', href: '/dashboard/calendar' },
  { label: 'Bookings', href: '/dashboard/bookings' },
  { label: 'Fleet', href: '/dashboard/fleet' },
]

function isActive(pathname: string, href: string): boolean {
  return activeHref(pathname, ALL_NAV_HREFS) === href
}

function hasActiveChild(pathname: string, children: NavItem[]): boolean {
  return children.some((c) => isActive(pathname, c.href))
}

function NavIcon({ label, className }: { label: string; className: string }) {
  const Icon = ICONS[label]
  return Icon ? <Icon className={className} /> : null
}

export default function Sidebar({ email, role, name, tenantName, tenantLogoUrl, featureFlags = {}, lang = 'en' }: Props) {
  const t = SHELL_TEXT[lang]
  const displayBrand = tenantName || 'éPure Drive'
  const brandInitials = (tenantName || 'éP')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [mobileOpen, setMobileOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)

  const isSuperuser = role === 'superuser'

  // Hidden entries: sections the role can't open (same list the middleware
  // enforces) and features the plan doesn't include.
  const hidden = useMemo(() => {
    const flagged = new Set(flagHiddenLabels(featureFlags))
    return (item: NavItem) => flagged.has(item.label) || !canAccessPath(role, item.href)
  }, [featureFlags, role])

  const sections = useMemo<NavSection[]>(() => {
    const all: NavSection[] = isSuperuser ? [...NAV_SECTIONS, { title: 'Admin', entries: [ADMIN_NAV] }] : NAV_SECTIONS
    return all
      .map((section) => ({
        ...section,
        entries: section.entries
          .map((entry): NavEntry | null => {
            if (!isGroup(entry)) return hidden(entry) ? null : entry
            if (flagHiddenLabels(featureFlags).includes(entry.label)) return null
            const children = entry.children.filter((c) => !hidden(c))
            return children.length > 0 ? { ...entry, children } : null
          })
          .filter((e): e is NavEntry => e != null),
      }))
      .filter((section) => section.entries.length > 0)
  }, [isSuperuser, hidden, featureFlags])

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const switchLanguage = () => {
    const next: DashLang = lang === 'es' ? 'en' : 'es'
    document.cookie = `${DASH_LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
    setAccountOpen(false)
    router.refresh()
  }

  // Open the group that holds the current page.
  useEffect(() => {
    const initialOpen: Record<string, boolean> = {}
    for (const section of sections) {
      for (const entry of section.entries) {
        if (isGroup(entry)) initialOpen[entry.label] = hasActiveChild(pathname, entry.children)
      }
    }
    setOpen(initialOpen)
  }, [pathname, sections])

  useEffect(() => {
    setMobileOpen(false)
    setAccountOpen(false)
  }, [pathname])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  // Close the account menu on an outside click or Escape.
  useEffect(() => {
    if (!accountOpen) return
    const onDown = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setAccountOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [accountOpen])

  const toggle = useCallback((label: string) =>
    setOpen((prev) => ({ ...prev, [label]: !prev[label] })), [])

  const canBook = canAccessPath(role, '/dashboard/bookings')

  const navContent = (
    <>
      {/* ── Brand Header ──────────────────────────────────────────────── */}
      <div className="h-20 flex items-center px-5 border-b border-surfaceBorder relative gap-3 shrink-0">
        <div className="absolute inset-0 bg-hero-glow opacity-40 mix-blend-screen pointer-events-none overflow-hidden" />
        <div className="relative z-10 w-9 h-9 rounded-lg overflow-hidden shrink-0 shadow-[0_0_12px_rgba(255,255,255,0.15)] bg-white/5 flex items-center justify-center">
          {tenantLogoUrl ? (
            <Image src={tenantLogoUrl} alt={displayBrand} width={36} height={36} className="w-full h-full object-cover" unoptimized />
          ) : tenantName ? (
            <span className="text-[11px] font-bold text-white/80 tracking-tight">{brandInitials}</span>
          ) : (
            <Image src="/favicon.svg" alt="éPure" width={36} height={36} className="w-full h-full" />
          )}
        </div>
        <span className="relative z-10 text-white font-semibold text-sm tracking-wide flex-1 truncate capitalize">{displayBrand}</span>
      </div>

      {/* ── Quick action ──────────────────────────────────────────────── */}
      {canBook && (
        <div className="px-3 pt-4 shrink-0">
          <IntentLink
            href="/dashboard/bookings?new=1"
            className="flex items-center justify-center gap-2 w-full px-3 py-2.5 rounded-xl bg-white text-black text-[13px] font-bold hover:bg-white/90 transition-colors"
          >
            <IconPlus className="w-4 h-4" />
            {t.newBooking}
          </IntentLink>
        </div>
      )}

      {/* ── Navigation ────────────────────────────────────────────────── */}
      <nav aria-label={t.mainNav} className="flex-1 px-3 py-4 overflow-y-auto custom-scrollbar">
        {sections.map((section, sIdx) => {
          const isAdmin = section.title === 'Admin'
          return (
            <div key={section.title} className={isAdmin ? 'mt-5 pt-4 border-t border-white/[0.06]' : sIdx > 0 ? 'mt-5' : ''}>
              {!isAdmin && (
                <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">
                  {navLabel(section.title, lang)}
                </div>
              )}
              <div className="space-y-0.5">
                {section.entries.map((entry) => {
                  if (isGroup(entry)) {
                    const isOpen = open[entry.label] ?? false
                    const groupActive = hasActiveChild(pathname, entry.children)
                    return (
                      <div key={entry.label}>
                        <button
                          type="button"
                          onClick={() => toggle(entry.label)}
                          aria-expanded={isOpen}
                          className={`flex items-center gap-3 w-full px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                            groupActive ? 'text-white bg-white/[0.06]' : 'text-white/65 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          <NavIcon label={entry.label} className={`w-4 h-4 shrink-0 ${isAdmin ? 'text-amber-400/60' : 'opacity-60'}`} />
                          <span className="flex-1 text-left">{isAdmin ? entry.label : navLabel(entry.label, lang)}</span>
                          <IconChevron className="w-3.5 h-3.5 opacity-40" open={isOpen} />
                        </button>
                        <div className={`overflow-hidden transition-all duration-300 ease-out ${isOpen ? 'max-h-[40rem] opacity-100' : 'max-h-0 opacity-0'}`}>
                          <div className="ml-5 pl-3 border-l border-white/[0.08] space-y-0.5 py-1">
                            {entry.children.map((child) => {
                              const active = isActive(pathname, child.href)
                              return (
                                <IntentLink
                                  key={child.href}
                                  href={child.href}
                                  tabIndex={isOpen ? undefined : -1}
                                  aria-current={active ? 'page' : undefined}
                                  className={`block px-3 py-1.5 rounded-lg text-[13px] transition-colors ${
                                    active ? 'bg-white/[0.10] text-white font-medium' : 'text-white/60 hover:text-white hover:bg-white/[0.05]'
                                  }`}
                                >
                                  {isAdmin ? child.label : navLabel(child.label, lang)}
                                </IntentLink>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )
                  }

                  const active = isActive(pathname, entry.href)
                  return (
                    <IntentLink
                      key={entry.href}
                      href={entry.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-white/[0.10] text-white shadow-[inset_3px_0_0_0_rgba(255,255,255,0.7)]'
                          : 'text-white/65 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <NavIcon label={entry.label} className={`w-4 h-4 shrink-0 ${active ? 'opacity-100' : 'opacity-60'}`} />
                      <span>{navLabel(entry.label, lang)}</span>
                    </IntentLink>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      {/* ── Account ───────────────────────────────────────────────────── */}
      <div ref={accountRef} className="p-3 border-t border-surfaceBorder bg-white/[0.02] relative shrink-0">
        {accountOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-1 bg-[#1a1a1e] border border-white/[0.10] rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.6)] p-1.5 z-10">
            <button
              type="button"
              onClick={switchLanguage}
              title={t.switchLanguageHint}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors text-[13px]"
            >
              <IconGlobe className="w-4 h-4" />
              {t.switchLanguage}
            </button>
            <IntentLink
              href="/dashboard/feedback"
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors text-[13px]"
            >
              <NavIcon label="Feedback" className="w-4 h-4" />
              {t.sendFeedback}
            </IntentLink>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-white/70 hover:text-red-300 hover:bg-red-500/[0.08] transition-colors text-[13px]"
            >
              <IconLogout className="w-4 h-4" />
              {t.logOut}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setAccountOpen((v) => !v)}
          aria-expanded={accountOpen}
          aria-haspopup="menu"
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors text-left ${
            accountOpen ? 'border-white/[0.14] bg-white/[0.05]' : 'border-white/[0.06] hover:border-white/[0.12] hover:bg-white/[0.04]'
          }`}
        >
          <span className="w-9 h-9 rounded-full bg-white/[0.10] border border-white/[0.12] flex items-center justify-center shrink-0 text-[13px] font-bold text-white/80">
            {name ? name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2) : email.slice(0, 2).toUpperCase()}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] text-white/85 font-medium truncate">{name || email}</span>
            {role && <span className="block text-[10px] text-white/40 font-medium uppercase tracking-wider">{isSuperuser ? 'Admin' : role}</span>}
          </span>
        </button>
      </div>
    </>
  )

  return (
    <>
      {/* Mobile top app bar */}
      <header className="fixed top-0 inset-x-0 z-30 md:hidden h-14 flex items-center gap-3 px-4 bg-black/70 backdrop-blur-xl border-b border-white/[0.08]">
        <button
          onClick={() => setMobileOpen(true)}
          className="w-10 h-10 -ml-1 rounded-xl flex items-center justify-center text-white hover:bg-white/10 active:bg-white/15 transition-colors"
          aria-label={t.openMenu}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <span className="text-sm font-bold text-white tracking-wide truncate flex-1">{displayBrand}</span>
        {canBook && (
          <IntentLink
            href="/dashboard/bookings?new=1"
            aria-label={t.newBooking}
            className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center bg-white text-black active:bg-white/80"
          >
            <IconPlus className="w-5 h-5" />
          </IntentLink>
        )}
      </header>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 glass z-20 flex-col shrink-0 h-full shadow-[4px_0_24px_rgba(0,0,0,0.5)] relative">
        {navContent}
      </aside>

      {/* Mobile bottom bar: the daily screens one tap away */}
      <nav
        aria-label={t.mainNav}
        className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-black/85 backdrop-blur-xl border-t border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5">
          {BOTTOM_TABS.filter((tab) => canAccessPath(role, tab.href)).map((tab) => {
            const active = isActive(pathname, tab.href)
            return (
              <li key={tab.href}>
                <IntentLink
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-medium transition-colors ${
                    active ? 'text-white' : 'text-white/50 active:text-white/80'
                  }`}
                >
                  <NavIcon label={tab.label} className="w-5 h-5" />
                  {navLabel(tab.label, lang)}
                </IntentLink>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t.openMenu}
              className={`w-full flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-medium transition-colors ${
                mobileOpen ? 'text-white' : 'text-white/50 active:text-white/80'
              }`}
            >
              <NavIcon label="More" className="w-5 h-5" />
              {navLabel('More', lang)}
            </button>
          </li>
        </ul>
      </nav>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Mobile menu drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 glass flex flex-col shadow-[4px_0_24px_rgba(0,0,0,0.5)] md:hidden transition-transform duration-300 ease-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <button
          onClick={() => setMobileOpen(false)}
          className="absolute top-6 right-4 z-10 w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors"
          aria-label={t.closeMenu}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        {navContent}
      </aside>
    </>
  )
}
