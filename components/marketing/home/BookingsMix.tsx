type Lang = 'en' | 'es'

// Turo trips and direct bookings in one list, each tagged with where it came
// from. Fictional names and numbers only: never put real customer data here.

const COPY = {
  en: {
    badge: 'One calendar',
    title: 'Turo and direct bookings, in one list.',
    subtitle:
      'Keep listing on Turo while you build your own site. Every trip shows up together, tagged by where it came from, so you can see what each channel really pays.',
    head: 'Upcoming trips',
    all: 'All',
    direct: 'Direct',
    turoFee: 'after Turo’s cut',
    noFee: 'no platform fee',
    points: [
      'Turo trips sync from your email and calendar',
      'Direct bookings come from your own site',
      'A car booked on one is blocked on the other',
    ],
  },
  es: {
    badge: 'Un solo calendario',
    title: 'Turo y reservas directas, en una sola lista.',
    subtitle:
      'Sigue en Turo mientras armas tu propio sitio. Todos los viajes aparecen juntos, marcados según de dónde vinieron, para que veas cuánto te deja cada canal.',
    head: 'Próximos viajes',
    all: 'Todos',
    direct: 'Directo',
    turoFee: 'después de la comisión de Turo',
    noFee: 'sin comisión de plataforma',
    points: [
      'Los viajes de Turo se sincronizan desde tu correo y calendario',
      'Las reservas directas llegan desde tu propio sitio',
      'Un auto reservado en uno queda bloqueado en el otro',
    ],
  },
} as const

const TRIPS = [
  { car: 'Porsche Cayenne', guest: 'M. Ortiz', dates: { en: 'Dec 14 – 17', es: '14 – 17 dic' }, amount: 1260, turo: false },
  { car: 'Audi Q3', guest: 'J. Carter', dates: { en: 'Dec 15 – 18', es: '15 – 18 dic' }, amount: 309, turo: true },
  { car: 'VW Atlas', guest: 'S. Rivera', dates: { en: 'Dec 16 – 20', es: '16 – 20 dic' }, amount: 688, turo: false },
  { car: 'Audi A3', guest: 'K. Nguyen', dates: { en: 'Dec 18 – 20', es: '18 – 20 dic' }, amount: 177, turo: true },
]

export default function BookingsMix({ lang = 'en' }: { lang?: Lang }) {
  const t = COPY[lang]
  return (
    <section className="relative py-28 bg-black" id="bookings">
      <div className="section-divider absolute top-0 left-0 right-0" />
      <div className="max-w-6xl mx-auto px-6 grid lg:grid-cols-2 gap-14 items-center">
        <div>
          <div className="inline-flex items-center gap-2 bg-white/[0.05] border border-white/[0.10] rounded-full px-4 py-1.5 mb-5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-silver uppercase">{t.badge}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-5 tracking-tight">{t.title}</h2>
          <p className="text-lg text-silver leading-relaxed mb-8">{t.subtitle}</p>
          <ul className="space-y-3">
            {t.points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-white/90">
                <svg className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="rounded-2xl border border-white/[0.10] bg-[#0d0d0d] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
          aria-hidden="true"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-white">{t.head}</span>
            <div className="flex gap-1 text-[11px]">
              <span className="rounded-full bg-white text-black font-semibold px-2.5 py-1">{t.all}</span>
              <span className="rounded-full bg-[#593cfb]/20 text-[#b7a9ff] px-2.5 py-1">Turo</span>
              <span className="rounded-full bg-white/[0.08] text-white px-2.5 py-1">{t.direct}</span>
            </div>
          </div>
          <ul className="divide-y divide-white/[0.06]">
            {TRIPS.map((trip) => (
              <li key={trip.car} className="flex items-center gap-4 py-3.5">
                <div className="w-10 h-10 rounded-lg bg-white/[0.06] flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 13l2-5a2 2 0 012-1.3h10A2 2 0 0119 8l2 5v4a1 1 0 01-1 1h-1a2 2 0 01-4 0H9a2 2 0 01-4 0H4a1 1 0 01-1-1v-4zm2 0h14" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] text-white font-medium truncate">{trip.car}</div>
                  <div className="text-[12px] text-silver truncate">
                    {trip.guest} · {trip.dates[lang]}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5 flex-shrink-0 ${
                    trip.turo ? 'bg-[#593cfb]/20 text-[#b7a9ff]' : 'bg-white/[0.08] text-white'
                  }`}
                >
                  {trip.turo ? 'Turo' : t.direct}
                </span>
                <div className="text-right flex-shrink-0 w-24">
                  <div className="text-[14px] text-white font-semibold">${trip.amount.toLocaleString('en-US')}</div>
                  <div className={`text-[10px] ${trip.turo ? 'text-silver' : 'text-emerald-400/90'}`}>
                    {trip.turo ? t.turoFee : t.noFee}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
