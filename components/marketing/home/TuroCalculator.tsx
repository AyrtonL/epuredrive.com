'use client'

import { useState } from 'react'

type Lang = 'en' | 'es'

// Turo US host plans: the host keeps 70%, 80% or 90% of the trip price depending on the
// protection plan (help.turo.com, "How earnings are calculated"). Card processing on a
// direct booking is estimated at ~3%.
const PLANS = [70, 80, 90] as const
const CARD_FEE = 0.03

const COPY = {
  en: {
    badge: 'Why book direct',
    title: 'See what Turo’s cut costs you each year.',
    subtitle:
      'Marketplaces keep 10% to 30% of every trip. On your own éPure Drive site you pay no commission, only normal card processing.',
    rate: 'Average daily rate',
    days: 'Rented days per month (whole fleet)',
    plan: 'Your Turo plan (you keep)',
    turo: 'You keep on Turo',
    direct: 'You keep booking direct',
    perMonth: '/ month',
    diff: 'Extra you keep per year',
    note:
      'Estimate only. Turo host plans keep 70%, 80% or 90% of the trip price; card processing on direct bookings estimated at 3%. Direct rentals need your own insurance and protection, which this does not include.',
    locale: 'en-US',
  },
  es: {
    badge: 'Por qué reservas directas',
    title: 'Mira cuánto te cuesta al año la comisión de Turo.',
    subtitle:
      'Los marketplaces se quedan entre el 10% y el 30% de cada viaje. En tu propio sitio de éPure Drive no pagas comisión, solo el procesamiento normal de la tarjeta.',
    rate: 'Precio promedio por día',
    days: 'Días alquilados por mes (toda la flota)',
    plan: 'Tu plan de Turo (lo que te quedas)',
    turo: 'Te quedas en Turo',
    direct: 'Te quedas con reservas directas',
    perMonth: '/ mes',
    diff: 'Lo que te quedas de más al año',
    note:
      'Solo es una estimación. Los planes de Turo te dejan el 70%, 80% o 90% del precio del viaje; el procesamiento de tarjeta en reservas directas se estima en 3%. Las reservas directas necesitan tu propio seguro y protección, que no se incluye aquí.',
    locale: 'en-US',
  },
} as const

export default function TuroCalculator({ lang = 'en' }: { lang?: Lang }) {
  const t = COPY[lang]
  const [rate, setRate] = useState(90)
  const [days, setDays] = useState(60)
  const [plan, setPlan] = useState<(typeof PLANS)[number]>(80)

  const gross = rate * days
  const turo = gross * (plan / 100)
  const direct = gross * (1 - CARD_FEE)
  const yearly = Math.max(0, (direct - turo) * 12)
  const fmt = (n: number) =>
    new Intl.NumberFormat(t.locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  return (
    <section className="relative py-28 bg-black overflow-hidden" id="savings">
      <div className="absolute inset-0 bg-warm-glow pointer-events-none" />
      <div className="max-w-6xl mx-auto px-6 relative z-10 grid lg:grid-cols-2 gap-14 items-center">
        <div>
          <div className="inline-flex items-center gap-2 bg-white/[0.05] border border-white/[0.10] rounded-full px-4 py-1.5 mb-5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-silver uppercase">{t.badge}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-5 tracking-tight">{t.title}</h2>
          <p className="text-lg text-silver leading-relaxed max-w-lg">{t.subtitle}</p>
        </div>

        <div className="rounded-2xl border border-white/[0.10] bg-white/[0.03] p-6 sm:p-8">
          <label className="block mb-6">
            <span className="flex justify-between text-sm text-silver mb-2">
              {t.rate}
              <span className="text-white font-semibold">{fmt(rate)}</span>
            </span>
            <input
              type="range"
              min={30}
              max={400}
              step={5}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="w-full accent-white"
            />
          </label>
          <label className="block mb-6">
            <span className="flex justify-between text-sm text-silver mb-2">
              {t.days}
              <span className="text-white font-semibold">{days}</span>
            </span>
            <input
              type="range"
              min={5}
              max={600}
              step={5}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-full accent-white"
            />
          </label>
          <fieldset className="mb-8">
            <legend className="text-sm text-silver mb-2">{t.plan}</legend>
            <div className="grid grid-cols-3 gap-2">
              {PLANS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlan(p)}
                  aria-pressed={plan === p}
                  className={`rounded-lg py-2.5 text-sm font-semibold border transition-colors ${
                    plan === p
                      ? 'bg-white text-black border-white'
                      : 'bg-white/[0.03] text-silver border-white/[0.10] hover:border-white/25'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4">
              <div className="text-xs text-silver mb-1">{t.turo}</div>
              <div className="text-xl font-bold text-white">
                {fmt(turo)}
                <span className="text-xs font-normal text-grey"> {t.perMonth}</span>
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4">
              <div className="text-xs text-silver mb-1">{t.direct}</div>
              <div className="text-xl font-bold text-white">
                {fmt(direct)}
                <span className="text-xs font-normal text-grey"> {t.perMonth}</span>
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-emerald-500/[0.08] border border-emerald-400/25 p-5 flex items-center justify-between gap-4" aria-live="polite">
            <span className="text-sm text-emerald-200">{t.diff}</span>
            <span className="text-3xl font-extrabold text-emerald-300 tracking-tight">{fmt(yearly)}</span>
          </div>
          <p className="text-[12px] text-grey leading-relaxed mt-4">{t.note}</p>
        </div>
      </div>
    </section>
  )
}
