// app/sites/[slug]/layout.tsx
import type React from 'react'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Tenant } from '@/lib/supabase/types'
import type { Metadata } from 'next'
import CookieConsent from '@/components/sites/CookieConsent'
import TenantMetaPixel from '@/components/sites/TenantMetaPixel'
import { getSiteBase } from '@/lib/utils/site-base'
import { buildTenantSiteSocialTags } from '@/lib/utils/fleet-metadata'
import { getSiteLang } from '@/lib/i18n/site-server'
import { siteDict } from '@/lib/i18n/site'
import { SiteLangProvider, SiteLangSwitch } from '@/components/sites/SiteLang'

interface Props {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const supabase = await createClient()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, brand_name')
    .eq('slug', params.slug)
    .single()

  const t = siteDict(await getSiteLang())
  const displayName = tenant?.brand_name || tenant?.name || t.navFleet

  // Only tenants with at least one bookable vehicle are offered to search
  // engines; empty / test sites stay reachable but are kept out of the index.
  let hasActiveFleet = false
  if (tenant?.id) {
    const { count } = await supabase
      .from('cars')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenant.id)
      .in('status', ['available', 'active'])
    .eq('is_sample', false)
    .eq('hide_from_site', false)
    hasActiveFleet = (count ?? 0) > 0
  }

  const description = await getSiteLang() === 'es'
    ? `Mira los vehículos disponibles de ${displayName} y reserva en línea.`
    : `Browse available vehicles from ${displayName} and book online.`

  return {
    // Tenant sites are white-label: no "| éPure Drive" suffix from the root template.
    title: { absolute: `${displayName} — ${t.navFleet}`, template: '%s' },
    description,
    // Own share tags, so no page of the site shows the éPure Drive SaaS preview.
    ...buildTenantSiteSocialTags(displayName, description),
    ...(hasActiveFleet ? {} : { robots: { index: false, follow: true } }),
  }
}

export default async function TenantLayout(props: Props) {
  const params = await props.params;

  const {
    children
  } = props;

  const supabase = await createClient()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, slug, logo_url, brand_name, primary_color, accent_color, plan, tagline, site_theme, meta_pixel_id')
    .eq('slug', params.slug)
    .single()

  if (!tenant) notFound()

  const typedTenant = tenant as Tenant
  const lang = await getSiteLang()
  const t = siteDict(lang)
  const base = await getSiteBase(params.slug)
  const home = base || '/'
  const displayName = typedTenant.brand_name || typedTenant.name
  const tagline = typedTenant.tagline || 'Premium Fleet'
  const theme = typedTenant.site_theme || 'dark'
  const isLight = theme === 'light'

  // Detect if a hex color is too light (luminance > 0.7) to be visible on white backgrounds
  function isColorTooLight(hex: string): boolean {
    const r = parseInt(hex.slice(1, 3), 16) / 255
    const g = parseInt(hex.slice(3, 5), 16) / 255
    const b = parseInt(hex.slice(5, 7), 16) / 255
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b
    return luminance > 0.7
  }

  // For light theme: if primary is too light, swap primary ↔ accent, or fall back to dark
  let primaryColor = typedTenant.primary_color || (isLight ? '#111111' : '#ffffff')
  let accentColor = typedTenant.accent_color || (isLight ? '#3B82F6' : '#f0f0f0')

  if (isLight && primaryColor && isColorTooLight(primaryColor)) {
    // If accent is dark enough, swap them; otherwise use a safe dark fallback
    if (accentColor && !isColorTooLight(accentColor)) {
      primaryColor = accentColor
      accentColor = typedTenant.primary_color || '#f0f0f0'
    } else {
      primaryColor = '#111111'
    }
  }

  return (
    <div
      className={`min-h-screen font-sans selection:bg-primary/30 scroll-smooth ${
        isLight
          ? 'bg-[#FAFAFA] text-gray-900'
          : 'bg-[#040404] text-white'
      }`}
      style={{ '--color-primary': primaryColor, '--color-accent': accentColor } as React.CSSProperties}
      data-theme={theme}
      lang={lang}
    >
      <SiteLangProvider lang={lang} theme={isLight ? 'light' : 'dark'}>
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-[3px] bg-primary z-[110] origin-left scale-x-0 transition-transform duration-300" id="scroll-progress" />

      <nav className="fixed top-0 inset-x-0 z-[100] h-20 transition-all duration-500 md:hover:h-24 group">
          <div className={`absolute inset-0 backdrop-blur-3xl border-b ${
            isLight
              ? 'bg-white/80 border-gray-200/60'
              : 'bg-[#040404]/40 border-white/5'
          }`} />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 group/logo cursor-pointer">
              <div className={`w-10 h-10 shrink-0 rounded-2xl border flex items-center justify-center group-hover/logo:border-primary/50 transition-all duration-500 ${
                isLight
                  ? 'bg-gray-100 border-gray-200'
                  : 'bg-white/5 border-white/10'
              }`}>
                {(tenant as Tenant).logo_url ? (
                  <Image src={(tenant as Tenant).logo_url!} alt={displayName} width={24} height={24} className="w-6 h-6 object-contain" />
                ) : (
                  <span className="font-outfit font-black text-xl text-primary tracking-tighter">É</span>
                )}
              </div>
              <a href={home} className="flex flex-col -space-y-1 min-w-0">
                <span className="font-outfit font-black text-base sm:text-lg tracking-tight truncate group-hover/logo:text-glow transition-all duration-500">{displayName}</span>
                <span className={`text-[10px] font-black uppercase tracking-[.3em] truncate ${isLight ? 'text-gray-400' : 'text-white/20'}`}>{tagline}</span>
              </a>
            </div>

            <div className="flex items-center gap-2 md:gap-8 shrink-0">
              <div className="hidden md:flex items-center gap-6">
                <a href={`${home}#fleet`} className={`text-[10px] font-black uppercase tracking-[.2em] transition-colors ${isLight ? 'text-gray-500 hover:text-gray-900' : 'text-white/70 hover:text-white'}`}>{t.navFleet}</a>
                <a href={`${home}#experience`} className={`text-[10px] font-black uppercase tracking-[.2em] transition-colors ${isLight ? 'text-gray-500 hover:text-gray-900' : 'text-white/70 hover:text-white'}`}>{t.navExperience}</a>
                <a href={`${home}#concierge`} className={`text-[10px] font-black uppercase tracking-[.2em] transition-colors ${isLight ? 'text-gray-500 hover:text-gray-900' : 'text-white/70 hover:text-white'}`}>{t.navConcierge}</a>
                <a href={`${base}/my-booking`} className={`text-[10px] font-black uppercase tracking-[.2em] transition-colors ${isLight ? 'text-gray-500 hover:text-gray-900' : 'text-white/70 hover:text-white'}`}>{t.navMyBooking}</a>
              </div>
              <SiteLangSwitch
                className={`hidden md:flex text-[10px] font-black uppercase tracking-[.2em] w-10 h-10 shrink-0 rounded-full border items-center justify-center transition-colors ${
                  isLight ? 'border-gray-200 text-gray-600 hover:text-gray-900' : 'border-white/10 text-white/70 hover:text-white'
                }`}
              />
              <a
                href={`${base}/fleet`}
                className={`font-black uppercase tracking-widest text-[10px] px-5 md:px-8 py-3 md:py-3.5 rounded-full whitespace-nowrap hover:scale-105 active:scale-95 transition-all shadow-xl ${
                  isLight
                    ? 'bg-gray-900 text-white hover:bg-gray-700 shadow-gray-900/10'
                    : 'bg-white text-black hover:bg-black hover:text-white hover:border hover:border-white/20 shadow-white/5'
                }`}
              >
                {t.navReserve}
              </a>
              {/* Phone menu — the inline links above are desktop-only */}
              <details data-site-menu className="md:hidden relative">
                <summary
                  aria-label={t.navMenu}
                  className={`list-none [&::-webkit-details-marker]:hidden cursor-pointer w-10 h-10 rounded-full border flex items-center justify-center ${
                    isLight ? 'border-gray-200 text-gray-900' : 'border-white/10 text-white'
                  }`}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="17" x2="20" y2="17" /></svg>
                </summary>
                <div className={`absolute right-0 top-12 w-56 p-2 rounded-2xl border shadow-2xl ${
                  isLight ? 'bg-white border-gray-200' : 'bg-[#0b0b0b] border-white/10'
                }`}>
                  <a href={`${home}#fleet`} className={`block px-4 py-3 rounded-xl text-xs font-black uppercase tracking-[.2em] ${isLight ? 'text-gray-700 hover:bg-gray-100' : 'text-white/80 hover:bg-white/5'}`}>{t.navFleet}</a>
                  <a href={`${home}#experience`} className={`block px-4 py-3 rounded-xl text-xs font-black uppercase tracking-[.2em] ${isLight ? 'text-gray-700 hover:bg-gray-100' : 'text-white/80 hover:bg-white/5'}`}>{t.navExperience}</a>
                  <a href={`${home}#concierge`} className={`block px-4 py-3 rounded-xl text-xs font-black uppercase tracking-[.2em] ${isLight ? 'text-gray-700 hover:bg-gray-100' : 'text-white/80 hover:bg-white/5'}`}>{t.navConcierge}</a>
                  <a href={`${base}/my-booking`} className={`block px-4 py-3 rounded-xl text-xs font-black uppercase tracking-[.2em] ${isLight ? 'text-gray-700 hover:bg-gray-100' : 'text-white/80 hover:bg-white/5'}`}>{t.navMyBooking}</a>
                  <SiteLangSwitch
                    full
                    className={`block w-full text-left px-4 py-3 rounded-xl text-xs font-black uppercase tracking-[.2em] ${isLight ? 'text-gray-700 hover:bg-gray-100' : 'text-white/80 hover:bg-white/5'}`}
                  />
                </div>
              </details>
            </div>
          </div>
        </nav>
        <main className="pt-20">
          {children}
        </main>

        <script dangerouslySetInnerHTML={{ __html: `
          window.addEventListener('scroll', () => {
            var winScroll = document.body.scrollTop || document.documentElement.scrollTop;
            var height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
            var scrolled = (winScroll / height);
            var el = document.getElementById('scroll-progress');
            if (el) el.style.transform = 'scaleX(' + scrolled + ')';
          });
          document.addEventListener('click', function (e) {
            var menu = document.querySelector('[data-site-menu]');
            if (!menu || !menu.open) return;
            if (!menu.contains(e.target) || e.target.closest('a')) menu.removeAttribute('open');
          });
        `}} />

        <CookieConsent />
        <TenantMetaPixel pixelId={typedTenant.meta_pixel_id} />

        {/* Powered by badge — hidden for Max/Enterprise (white-label) */}
        {!['max', 'enterprise'].includes((tenant as Tenant & { plan?: string }).plan ?? '') && (
          <div className="fixed bottom-4 right-4 z-50">
            <a
              href="https://epuredrive.com"
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-2 backdrop-blur-xl border px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all shadow-lg ${
                isLight
                  ? 'bg-white/80 border-gray-200 text-gray-400 hover:text-gray-600 hover:border-gray-300'
                  : 'bg-black/80 border-white/10 text-white/40 hover:text-white/70 hover:border-white/20'
              }`}
            >
              Powered by
              <span className={`font-black italic ${isLight ? 'text-gray-900' : 'text-white'}`}>éPure</span>
            </a>
          </div>
        )}
      </SiteLangProvider>
    </div>
  )
}
