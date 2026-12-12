type Lang = 'en' | 'es'

// Four large cards, each with a small picture of the real screen, in place of
// a wall of icons. All names and numbers are fictional: never put real
// customer data here.

const COPY = {
  en: {
    badge: 'See it working',
    title: 'The four screens you’ll open every day.',
    subtitle: 'Not a list of features. This is what running your fleet looks like in éPure Drive.',
    cards: {
      turo: {
        title: 'Turo trips come in by themselves',
        body: 'Trips from your Turo emails and calendar land next to your direct bookings, so a car never gets booked twice.',
        source: 'From your email',
      },
      map: {
        title: 'Every car on the map',
        body: 'Live location and mileage from Bouncie, with the car’s current renter one tap away.',
        out: 'On trip',
        parked: 'Parked',
      },
      jobs: {
        title: 'Today’s jobs for the team',
        body: 'Handoffs, returns and cleanings in time order. Assign each one and tick it off when it’s done.',
        head: 'Today',
        pickup: 'Handoff',
        ret: 'Return',
        clean: 'Cleaning',
        done: 'Done',
      },
      profit: {
        title: 'Profit for each car',
        body: 'Revenue minus expenses for every vehicle, so you know which cars pay and which ones to sell.',
        head: 'Profit this month',
      },
    },
  },
  es: {
    badge: 'Míralo funcionando',
    title: 'Las cuatro pantallas que vas a abrir todos los días.',
    subtitle: 'No es una lista de funciones. Así se ve manejar tu flota en éPure Drive.',
    cards: {
      turo: {
        title: 'Los viajes de Turo entran solos',
        body: 'Los viajes de tus correos y calendario de Turo aparecen junto a tus reservas directas, así ningún auto se reserva dos veces.',
        source: 'Desde tu correo',
      },
      map: {
        title: 'Todos los autos en el mapa',
        body: 'Ubicación y millaje en vivo desde Bouncie, con el cliente actual del auto a un toque.',
        out: 'En viaje',
        parked: 'Estacionado',
      },
      jobs: {
        title: 'Las tareas del día del equipo',
        body: 'Entregas, devoluciones y limpiezas por hora. Asigna cada una y márcala cuando esté hecha.',
        head: 'Hoy',
        pickup: 'Entrega',
        ret: 'Devolución',
        clean: 'Limpieza',
        done: 'Hecha',
      },
      profit: {
        title: 'La ganancia de cada auto',
        body: 'Ingresos menos gastos de cada vehículo, para saber qué autos rinden y cuáles conviene vender.',
        head: 'Ganancia del mes',
      },
    },
  },
} as const

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-xl border border-white/[0.10] bg-[#0d0d0d] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.5)] h-[196px] overflow-hidden"
      aria-hidden="true"
    >
      {children}
    </div>
  )
}

function TuroMock({ lang }: { lang: Lang }) {
  const t = COPY[lang].cards.turo
  const rows = [
    { car: 'Audi Q3', dates: lang === 'es' ? '18 – 21 dic' : 'Dec 18 – 21', amount: '$412', turo: true },
    { car: 'VW Atlas', dates: lang === 'es' ? '19 – 23 dic' : 'Dec 19 – 23', amount: '$688', turo: false },
    { car: 'Audi A3', dates: lang === 'es' ? '20 – 22 dic' : 'Dec 20 – 22', amount: '$236', turo: true },
  ]
  return (
    <Frame>
      <ul className="space-y-2.5">
        {rows.map((r, i) => (
          <li
            key={r.car}
            className={`flex items-center justify-between rounded-lg border px-3 py-2.5 ${
              i === 0 ? 'border-emerald-400/30 bg-emerald-400/[0.05]' : 'border-white/[0.07] bg-white/[0.02]'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[13px] text-white font-medium truncate">{r.car}</div>
              <div className="text-[11px] text-silver">{r.dates}</div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5 ${
                  r.turo ? 'bg-[#593cfb]/20 text-[#b7a9ff]' : 'bg-white/[0.08] text-white'
                }`}
              >
                {r.turo ? 'Turo' : lang === 'es' ? 'Directo' : 'Direct'}
              </span>
              <span className="text-[13px] text-white font-semibold">{r.amount}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-[11px] text-emerald-400/80 flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        Audi Q3 · {t.source}
      </p>
    </Frame>
  )
}

function MapMock({ lang }: { lang: Lang }) {
  const t = COPY[lang].cards.map
  const cars = [
    { x: 62, y: 48, label: 'Cayenne', out: true },
    { x: 178, y: 92, label: 'Atlas', out: true },
    { x: 118, y: 128, label: 'Q3', out: false },
    { x: 232, y: 40, label: 'A3', out: false },
  ]
  return (
    <Frame>
      <svg viewBox="0 0 280 164" className="w-full h-full">
        <rect width="280" height="164" rx="8" fill="#111" />
        {[30, 70, 110, 150].map((y) => (
          <line key={`h${y}`} x1="0" x2="280" y1={y} y2={y} stroke="#1f1f1f" strokeWidth="6" />
        ))}
        {[40, 100, 160, 220].map((x) => (
          <line key={`v${x}`} y1="0" y2="164" x1={x} x2={x} stroke="#1f1f1f" strokeWidth="6" />
        ))}
        <path d="M0 140 C 70 120, 120 160, 280 100" stroke="#2a2a2a" strokeWidth="10" fill="none" />
        {cars.map((c) => (
          <g key={c.label}>
            {c.out && <circle cx={c.x} cy={c.y} r="11" fill="#34d399" opacity="0.18" />}
            <circle cx={c.x} cy={c.y} r="5" fill={c.out ? '#34d399' : '#e5e5e5'} />
            <rect x={c.x + 8} y={c.y - 9} width={c.label.length * 6.2 + 10} height="16" rx="4" fill="#000" opacity="0.8" />
            <text x={c.x + 13} y={c.y + 2.5} fontSize="9.5" fill="#fff" fontFamily="system-ui, sans-serif">
              {c.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="-mt-7 flex gap-3 px-2 text-[10px] text-silver relative">
        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />{t.out}</span>
        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-white/80" />{t.parked}</span>
      </div>
    </Frame>
  )
}

function JobsMock({ lang }: { lang: Lang }) {
  const t = COPY[lang].cards.jobs
  const rows = [
    { time: '9:00', kind: t.pickup, car: 'Porsche Cayenne', who: 'MR', done: true },
    { time: '1:30', kind: t.ret, car: 'VW Atlas', who: 'JL', done: false },
    { time: '2:30', kind: t.clean, car: 'VW Atlas', who: 'JL', done: false },
  ]
  return (
    <Frame>
      <div className="text-[10px] font-bold tracking-[0.18em] uppercase text-silver mb-2.5">{t.head}</div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.time + r.kind} className="flex items-center gap-3 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
            <span
              className={`w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 ${
                r.done ? 'bg-emerald-400 border-emerald-400 text-black' : 'border-white/30'
              }`}
            >
              {r.done && (
                <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </span>
            <span className="text-[11px] text-silver w-8 flex-shrink-0">{r.time}</span>
            <span className={`text-[13px] flex-1 truncate ${r.done ? 'text-silver line-through' : 'text-white'}`}>
              {r.kind} · {r.car}
            </span>
            <span className="w-6 h-6 rounded-full bg-white/[0.08] text-[9px] font-bold text-white flex items-center justify-center flex-shrink-0">
              {r.who}
            </span>
          </li>
        ))}
      </ul>
    </Frame>
  )
}

function ProfitMock({ lang }: { lang: Lang }) {
  const t = COPY[lang].cards.profit
  const cars = [
    { name: 'Porsche Cayenne', value: 2140 },
    { name: 'VW Atlas', value: 1380 },
    { name: 'Audi Q3', value: 910 },
    { name: 'Audi A3', value: -120 },
  ]
  const max = Math.max(...cars.map((c) => Math.abs(c.value)))
  return (
    <Frame>
      <div className="text-[10px] font-bold tracking-[0.18em] uppercase text-silver mb-3">{t.head}</div>
      <ul className="space-y-3">
        {cars.map((c) => (
          <li key={c.name}>
            <div className="flex justify-between text-[12px] mb-1">
              <span className="text-white">{c.name}</span>
              <span className={c.value < 0 ? 'text-red-400' : 'text-emerald-400'}>
                {c.value < 0 ? '−' : ''}${Math.abs(c.value).toLocaleString('en-US')}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.06]">
              <div
                className={`h-1.5 rounded-full ${c.value < 0 ? 'bg-red-400/70' : 'bg-emerald-400/80'}`}
                style={{ width: `${Math.max(6, (Math.abs(c.value) / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Frame>
  )
}

export default function ProductCards({ lang = 'en' }: { lang?: Lang }) {
  const t = COPY[lang]
  const cards = [
    { key: 'turo', copy: t.cards.turo, mock: <TuroMock lang={lang} /> },
    { key: 'map', copy: t.cards.map, mock: <MapMock lang={lang} /> },
    { key: 'jobs', copy: t.cards.jobs, mock: <JobsMock lang={lang} /> },
    { key: 'profit', copy: t.cards.profit, mock: <ProfitMock lang={lang} /> },
  ]
  return (
    <section className="relative py-28 bg-black" id="product">
      <div className="section-divider absolute top-0 left-0 right-0" />
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-white/[0.05] border border-white/[0.10] rounded-full px-4 py-1.5 mb-5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-silver uppercase">{t.badge}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-5 tracking-tight max-w-3xl mx-auto">{t.title}</h2>
          <p className="text-lg text-silver max-w-xl mx-auto">{t.subtitle}</p>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {cards.map((c) => (
            <article
              key={c.key}
              className="rounded-3xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-transparent p-6 md:p-8 hover:border-white/[0.16] transition-colors"
            >
              {c.mock}
              <h3 className="text-xl font-semibold text-white mt-7 mb-2">{c.copy.title}</h3>
              <p className="text-silver leading-relaxed">{c.copy.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
