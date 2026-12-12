type Lang = 'en' | 'es'

const TOOLS: Record<Lang, { href: string; tag: string; title: string; body: string }[]> = {
  en: [
    {
      href: '/#savings',
      tag: 'Calculator',
      title: 'Turo vs. direct booking calculator',
      body: 'Enter your daily rate and trips per month to see how much more you keep when renters book you directly.',
    },
    {
      href: '/guides/turo-to-direct-bookings',
      tag: 'Guide',
      title: 'Move from Turo to direct bookings',
      body: 'A step-by-step plan to get repeat renters booking on your own site while you keep listing on Turo.',
    },
    {
      href: '/guides/start-car-rental-business-florida',
      tag: 'Guide',
      title: 'Start a car rental business in Florida',
      body: 'Licenses, insurance, taxes and the first cars: what you need before your first rental.',
    },
    {
      href: '/whats-new',
      tag: 'Updates',
      title: 'What’s new in éPure Drive',
      body: 'Every feature we shipped for rental operators, newest first.',
    },
  ],
  es: [
    {
      href: '/es#savings',
      tag: 'Calculadora',
      title: 'Calculadora Turo vs. reserva directa',
      body: 'Pon tu tarifa diaria y tus viajes al mes para ver cuánto más te queda cuando el cliente te reserva directo.',
    },
    {
      href: '/guides/turo-to-direct-bookings',
      tag: 'Guía (en inglés)',
      title: 'Pasar de Turo a reservas directas',
      body: 'Un plan paso a paso para que tus clientes frecuentes reserven en tu sitio mientras sigues en Turo.',
    },
    {
      href: '/guides/start-car-rental-business-florida',
      tag: 'Guía (en inglés)',
      title: 'Abrir un rent a car en Florida',
      body: 'Licencias, seguro, impuestos y los primeros autos: lo que necesitas antes de tu primer alquiler.',
    },
    {
      href: '/es/novedades',
      tag: 'Novedades',
      title: 'Lo nuevo en éPure Drive',
      body: 'Cada función que lanzamos para empresas de alquiler, de la más nueva a la más antigua.',
    },
  ],
}

export default function FreeToolsList({ lang = 'en' }: { lang?: Lang }) {
  return (
    <ul className="list-none pl-0 !mt-0 grid sm:grid-cols-2 gap-4">
      {TOOLS[lang].map((tool) => (
        <li key={tool.href} className="!pl-0">
          <a
            href={tool.href}
            className="block h-full rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 no-underline hover:border-white/[0.18] hover:bg-white/[0.04] transition-colors"
          >
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-400">{tool.tag}</span>
            <span className="block text-white font-semibold text-lg mt-2 mb-1.5">{tool.title}</span>
            <span className="block text-sm text-silver leading-relaxed">{tool.body}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
