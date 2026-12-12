import Image from 'next/image'
import TrackedCTA from '@/components/marketing/TrackedCTA'
import { latestWhatsNew } from '@/lib/marketing/whats-new'

type Lang = 'en' | 'es'

const COPY = {
  en: {
    eyebrow: 'Car rental software, built inside a real Miami fleet',
    h1a: 'Your own car rental booking site.',
    h1b: 'Zero commission per booking.',
    sub: 'Give your renters a branded site to book and pay online, send e-signed agreements automatically, and run every car from one dashboard. Free to start.',
    primary: 'Start free',
    secondary: 'See it in action',
    ticks: ['No credit card', 'Live in minutes', 'Works with Turo'],
    newLabel: 'New',
    newHref: '/whats-new',
    newMore: 'See what’s new',
    mock: {
      url: 'yourbrand.epuredrive.com',
      brand: 'Your Brand',
      nav: ['Fleet', 'How it works', 'Contact'],
      car: 'Porsche Cayenne Coupe',
      meta: '5 seats · Automatic · Miami',
      perDay: '/day',
      book: 'Book now',
      dates: 'Dec 18 – Dec 21',
      confirmed: 'Booking confirmed',
      checks: ['Paid online · $735', 'Rental agreement e-signed', 'Calendar updated'],
      revenue: 'Revenue this month',
      revenueValue: '$12,480',
      fleetOut: 'Cars out today',
      fleetOutValue: '6 of 8',
    },
  },
  es: {
    eyebrow: 'Software para rent a car, creado dentro de una flota real en Miami',
    h1a: 'Tu propio sitio de reservas para rent a car.',
    h1b: 'Cero comisión por reserva.',
    sub: 'Tus clientes reservan y pagan online en un sitio con tu marca, el contrato se firma digitalmente solo y manejas toda la flota desde un panel. Gratis para empezar.',
    primary: 'Empieza gratis',
    secondary: 'Mira cómo funciona',
    ticks: ['Sin tarjeta', 'Listo en minutos', 'Funciona con Turo'],
    newLabel: 'Nuevo',
    newHref: '/es/novedades',
    newMore: 'Ver novedades',
    mock: {
      url: 'tumarca.epuredrive.com',
      brand: 'Tu Marca',
      nav: ['Flota', 'Cómo funciona', 'Contacto'],
      car: 'Porsche Cayenne Coupe',
      meta: '5 asientos · Automático · Miami',
      perDay: '/día',
      book: 'Reservar',
      dates: '18 – 21 dic',
      confirmed: 'Reserva confirmada',
      checks: ['Pagado online · $735', 'Contrato firmado digitalmente', 'Calendario actualizado'],
      revenue: 'Ingresos este mes',
      revenueValue: '$12,480',
      fleetOut: 'Autos fuera hoy',
      fleetOutValue: '6 de 8',
    },
  },
} as const

function Check({ className = '' }: { className?: string }) {
  return (
    <svg className={`w-3.5 h-3.5 flex-shrink-0 ${className}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  )
}

/** Illustrative product mock. All data is fictional — never put real customer data here. */
function ProductMock({ lang }: { lang: Lang }) {
  const m = COPY[lang].mock
  return (
    <div className="relative w-full max-w-[560px] mx-auto lg:mx-0" aria-hidden="true">
      {/* Browser frame: tenant booking site */}
      <div className="rounded-2xl overflow-hidden border border-white/[0.12] bg-[#0d0d0d] shadow-[0_40px_120px_rgba(0,0,0,0.7)]">
        <div className="flex items-center gap-2 px-4 py-3 bg-[#161616] border-b border-white/[0.06]">
          <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
          <span className="ml-3 flex-1 rounded-md bg-white/[0.05] px-3 py-1 text-[11px] text-silver font-mono truncate">
            {m.url}
          </span>
        </div>
        <div className="px-5 py-3 flex items-center justify-between border-b border-white/[0.05]">
          <span className="text-sm font-bold text-white tracking-tight">{m.brand}</span>
          <span className="hidden sm:flex gap-4 text-[11px] text-silver">
            {m.nav.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </div>
        <div className="p-5">
          <div className="relative aspect-[16/10] rounded-xl overflow-hidden">
            <Image
              src="/assets/images/hero-cayenne.jpg"
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 520px, 90vw"
              className="object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
            <div className="absolute left-4 bottom-3 right-4 flex items-end justify-between gap-3">
              <div>
                <div className="text-white font-semibold text-sm sm:text-base leading-tight">{m.car}</div>
                <div className="text-[11px] text-dustGrey">{m.meta}</div>
              </div>
              <div className="text-right">
                <span className="text-white font-bold text-lg">$245</span>
                <span className="text-[11px] text-dustGrey">{m.perDay}</span>
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div className="flex-1 rounded-lg border border-white/[0.10] bg-white/[0.03] px-3 py-2.5 text-xs text-silver">
              {m.dates}
            </div>
            <div className="rounded-lg bg-white text-black text-xs font-semibold px-4 py-2.5">{m.book}</div>
          </div>
        </div>
      </div>

      {/* Floating: booking confirmed */}
      <div className="absolute -left-4 sm:-left-10 -bottom-10 sm:-bottom-8 w-[250px] rounded-xl border border-white/[0.12] bg-[#121212]/95 backdrop-blur-md p-4 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-6 h-6 rounded-full bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
            <Check />
          </span>
          <span className="text-sm font-semibold text-white">{m.confirmed}</span>
        </div>
        <ul className="space-y-1.5">
          {m.checks.map((c) => (
            <li key={c} className="flex items-center gap-2 text-[12px] text-dustGrey">
              <Check className="text-emerald-400/80" />
              {c}
            </li>
          ))}
        </ul>
      </div>

      {/* Floating: dashboard stat */}
      <div className="hidden sm:block absolute -right-6 -top-6 w-[190px] rounded-xl border border-white/[0.12] bg-[#121212]/95 backdrop-blur-md p-4 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <div className="text-[10px] font-bold tracking-[0.18em] uppercase text-silver mb-1">{m.revenue}</div>
        <div className="text-2xl font-extrabold text-white tracking-tight">{m.revenueValue}</div>
        <svg viewBox="0 0 120 28" className="w-full h-7 mt-2 text-emerald-400" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M0 24 L15 20 L30 22 L45 14 L60 16 L75 9 L90 11 L105 5 L120 3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <span className="text-silver">{m.fleetOut}</span>
          <span className="text-white font-semibold">{m.fleetOutValue}</span>
        </div>
      </div>
    </div>
  )
}

export default function HomeHero({ lang = 'en' }: { lang?: Lang }) {
  const t = COPY[lang]
  const [latest] = latestWhatsNew(1)
  return (
    <section className="relative overflow-hidden bg-black">
      <div className="absolute inset-0 bg-grid-lines opacity-60 pointer-events-none" />
      <div className="absolute inset-0 bg-warm-glow pointer-events-none" />
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full bg-white/[0.04] blur-[120px] pointer-events-none" />

      <div className="relative max-w-6xl mx-auto px-6 pt-32 pb-28 lg:pt-40 lg:pb-36 grid lg:grid-cols-[1.05fr_1fr] gap-16 lg:gap-12 items-center">
        <div className="text-center lg:text-left">
          {latest && (
            <a
              href={t.newHref}
              className="group flex w-fit mx-auto lg:mx-0 items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/[0.06] pl-1.5 pr-3.5 py-1 mb-4 text-[12px] text-silver hover:border-emerald-400/45 hover:text-white transition-colors"
            >
              <span className="rounded-full bg-emerald-400 text-black text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                {t.newLabel}
              </span>
              <span className="font-medium text-white">{latest.title[lang]}</span>
              <span className="hidden sm:inline text-silver group-hover:text-white">· {t.newMore} →</span>
            </a>
          )}
          <div className="inline-flex items-center gap-2.5 bg-white/[0.06] border border-white/[0.12] rounded-full px-4 py-2 mb-7 animate-fade-in">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />
            <span className="text-[11px] font-semibold tracking-[0.12em] text-silver uppercase">{t.eyebrow}</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.6rem] font-extrabold text-white leading-[1.05] mb-6 tracking-tight animate-fade-in-up">
            {t.h1a}
            <br />
            <span className="text-gradient">{t.h1b}</span>
          </h1>

          <p className="text-lg text-silver max-w-xl mx-auto lg:mx-0 mb-10 leading-relaxed animate-fade-in-up animation-delay-100">
            {t.sub}
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-4 justify-center lg:justify-start animate-fade-in-up animation-delay-200">
            <TrackedCTA
              href="/sign-up"
              location={lang === 'es' ? 'hero-es' : 'hero'}
              className="bg-white text-black font-semibold px-9 py-4 rounded-xl text-base hover:bg-white/90 active:scale-[0.97] transition-all cta-glow"
            >
              {t.primary}
            </TrackedCTA>
            <a
              href="#tour"
              className="inline-flex items-center gap-2 text-white text-sm font-medium bg-white/[0.06] border border-white/[0.14] px-6 py-4 rounded-xl hover:bg-white/[0.10] transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
              {t.secondary}
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 mt-7 animate-fade-in-up animation-delay-300">
            {t.ticks.map((tick) => (
              <span key={tick} className="flex items-center gap-1.5 text-[13px] text-silver">
                <Check className="text-emerald-400/80" />
                {tick}
              </span>
            ))}
          </div>
        </div>

        <ProductMock lang={lang} />
      </div>
    </section>
  )
}
