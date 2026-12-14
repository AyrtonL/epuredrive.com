import TrackedCTA from '@/components/marketing/TrackedCTA'

type Lang = 'en' | 'es'

// Short plan list for the homepage while the free launch is on. Plans are
// ordered by how many cars they cover. Paid plans are free during the launch;
// the price each one will have afterwards is shown under it, matching the
// pricing page. When the launch ends the full pricing section on the homepage
// takes over.

const COPY = {
  en: {
    badge: 'Plans',
    title: 'Pick a plan by the size of your fleet.',
    subtitle: 'Every account gets every paid feature free while we launch. No credit card to start.',
    cars: (n: number) => `Up to ${n} cars`,
    free: 'Free forever',
    launch: 'Free during launch',
    after: (price: string) => `Then ${price} / month`,
    plans: {
      Starter: 'A branded booking site, online payments and booking management.',
      Pro: 'Your own domain, tax reports, license check and deposit hold.',
      Max: 'For bigger fleets, with API access, priority support and a setup call.',
    },
    more: 'See plan details',
    moreHref: '/pricing',
    cta: 'Start free',
    bigger: 'More than 60 cars or several locations?',
    talk: 'Talk to us',
  },
  es: {
    badge: 'Planes',
    title: 'Elige tu plan según el tamaño de tu flota.',
    subtitle: 'Mientras lanzamos, cada cuenta tiene gratis todas las funciones pagas. Sin tarjeta para empezar.',
    cars: (n: number) => `Hasta ${n} autos`,
    free: 'Gratis para siempre',
    launch: 'Gratis durante el lanzamiento',
    after: (price: string) => `Después ${price} / mes`,
    plans: {
      Starter: 'Sitio de reservas con tu marca, pagos online y gestión de reservas.',
      Pro: 'Tu propio dominio, reportes de impuestos, verificación de licencia y depósito retenido.',
      Max: 'Para flotas más grandes, con acceso a la API, soporte prioritario y una llamada de configuración.',
    },
    more: 'Ver detalles de los planes',
    moreHref: '/pricing',
    cta: 'Empieza gratis',
    bigger: '¿Más de 60 autos o varias sucursales?',
    talk: 'Escríbenos',
  },
} as const

const PLANS = [
  { name: 'Starter', cars: 5, forever: true, price: null },
  { name: 'Pro', cars: 25, forever: false, price: '$19' },
  { name: 'Max', cars: 60, forever: false, price: '$39' },
] as const

export default function PlansStrip({ lang = 'en' }: { lang?: Lang }) {
  const t = COPY[lang]
  return (
    <section className="relative py-28 bg-black" id="pricing">
      <div className="section-divider absolute top-0 left-0 right-0" />
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-14">
          <div className="inline-flex items-center gap-2 bg-white/[0.05] border border-white/[0.10] rounded-full px-4 py-1.5 mb-5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-silver uppercase">{t.badge}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-5 tracking-tight">{t.title}</h2>
          <p className="text-lg text-silver max-w-xl mx-auto">{t.subtitle}</p>
        </div>

        <ol className="grid md:grid-cols-3 gap-5">
          {PLANS.map((plan, i) => (
            <li
              key={plan.name}
              className={`rounded-2xl border p-7 flex flex-col ${
                i === 1 ? 'border-white/20 bg-white/[0.05]' : 'border-white/[0.08] bg-white/[0.02]'
              }`}
            >
              <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-silver mb-4">{plan.name}</div>
              <div className="text-3xl font-bold text-white tracking-tight mb-1">{t.cars(plan.cars)}</div>
              <div className={`text-sm ${plan.price ? 'mb-1' : 'mb-5'} ${plan.forever ? 'text-white' : 'text-emerald-400'}`}>
                {plan.forever ? t.free : t.launch}
              </div>
              {plan.price && <div className="text-xs text-silver mb-5">{t.after(plan.price)}</div>}
              <p className="text-sm text-silver leading-relaxed flex-1">{t.plans[plan.name]}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <TrackedCTA
            href="/sign-up"
            location="plans-strip"
            className="inline-block bg-white text-black font-semibold px-8 py-3.5 rounded-xl text-sm hover:bg-white/90 transition-colors"
          >
            {t.cta}
          </TrackedCTA>
          <a href={t.moreHref} className="text-sm text-white font-medium underline underline-offset-4 hover:text-white/80">
            {t.more} →
          </a>
        </div>
        <p className="text-center text-sm text-silver mt-8">
          {t.bigger}{' '}
          <a
            href="mailto:info@epuredrive.com?subject=Enterprise%20Inquiry"
            className="text-white font-medium underline underline-offset-4 hover:text-white/80"
          >
            {t.talk} →
          </a>
        </p>
      </div>
    </section>
  )
}
