type Lang = 'en' | 'es'

// Founder sign-off. Set FOUNDER_PHOTO to an image in /public (for example
// '/assets/founder.webp') to replace the initials.
const FOUNDER_NAME = 'Ayrton Lohigorry'
const FOUNDER_PHOTO: string | null = null

const COPY = {
  en: {
    badge: 'Why éPure Drive',
    title: 'Built by a rental operator, not a software company.',
    body: [
      'éPure Drive started as the system behind a small rental fleet in Miami. Every feature came from a real problem of running cars day to day: chasing payments, double bookings with Turo, paper agreements and tax season.',
      'That is why it stays simple and is priced for independent fleets.',
    ],
    points: ['Made for fleets of 1 to 60 cars', 'No commission on bookings', 'Support from the people who built it'],
    role: 'Co-founder · runs a rental fleet in Miami',
  },
  es: {
    badge: 'Por qué éPure Drive',
    title: 'Creado por alguien que alquila autos, no por una empresa de software.',
    body: [
      'éPure Drive nació como el sistema detrás de una pequeña flota de alquiler en Miami. Cada función salió de un problema real del día a día: cobrar a tiempo, reservas dobles con Turo, contratos en papel y la temporada de impuestos.',
      'Por eso es simple y tiene precios pensados para flotas independientes.',
    ],
    points: ['Para flotas de 1 a 60 autos', 'Sin comisión por reserva', 'Soporte de quienes lo crearon'],
    role: 'Cofundador · opera una flota de alquiler en Miami',
  },
} as const

export default function FounderNote({ lang = 'en' }: { lang?: Lang }) {
  const t = COPY[lang]
  return (
    <section className="relative py-24 bg-black">
      <div className="section-divider absolute top-0 left-0 right-0" />
      <div className="max-w-4xl mx-auto px-6">
        <div className="rounded-3xl border border-white/[0.10] bg-gradient-to-b from-white/[0.05] to-transparent p-8 md:p-12">
          <div className="inline-flex items-center gap-2 bg-white/[0.05] border border-white/[0.10] rounded-full px-4 py-1.5 mb-5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-silver uppercase">{t.badge}</span>
          </div>
          <h2 className="text-2xl md:text-4xl font-bold text-white mb-6 tracking-tight">{t.title}</h2>
          {t.body.map((p) => (
            <p key={p} className="text-silver leading-relaxed mb-4 text-lg">
              {p}
            </p>
          ))}
          <div className="flex items-center gap-4 mt-8 mb-8">
            {FOUNDER_PHOTO ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={FOUNDER_PHOTO}
                alt={FOUNDER_NAME}
                width={56}
                height={56}
                className="w-14 h-14 rounded-full object-cover border border-white/[0.15]"
              />
            ) : (
              <span
                className="w-14 h-14 rounded-full bg-gradient-to-br from-white/[0.18] to-white/[0.04] border border-white/[0.15] flex items-center justify-center text-xl font-bold text-white"
                aria-hidden="true"
              >
                {FOUNDER_NAME.split(' ').map((w) => w.charAt(0)).join('')}
              </span>
            )}
            <div>
              <div className="text-white font-semibold text-lg leading-tight">{FOUNDER_NAME}</div>
              <div className="text-sm text-silver">{t.role}</div>
            </div>
          </div>
          <ul className="flex flex-wrap gap-3">
            {t.points.map((p) => (
              <li key={p} className="text-sm text-white bg-white/[0.06] border border-white/[0.10] rounded-full px-4 py-1.5">
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
