type Lang = 'en' | 'es'

const LABEL: Record<Lang, string> = {
  en: 'Works with the tools you already use',
  es: 'Funciona con las herramientas que ya usas',
}

// Each logo sits on a white chip in its own brand colors. The logo files use
// white shapes inside colored ones, so recoloring them to one tone blurs them.
const LOGOS: { name: string; src?: string; h?: string; color?: string }[] = [
  { name: 'Turo', src: '/assets/logos/turo.svg', h: 'h-5' },
  { name: 'Stripe', color: 'text-[#635BFF]' },
  { name: 'Square', color: 'text-black' },
  { name: 'QuickBooks', src: '/assets/logos/quickbooks.svg', h: 'h-6' },
  { name: 'Google Calendar', src: '/assets/logos/google-calendar.svg', h: 'h-7' },
  { name: 'Bouncie', src: '/assets/logos/bouncie.svg', h: 'h-4' },
  { name: 'WhatsApp', color: 'text-[#128C7E]' },
]

export default function LogoStrip({ lang = 'en' }: { lang?: Lang }) {
  return (
    <section className="relative bg-black py-12">
      <div className="section-divider absolute top-0 left-0 right-0" />
      <div className="max-w-5xl mx-auto px-6">
        <p className="text-center text-[11px] font-semibold tracking-[0.25em] text-grey uppercase mb-8">
          {LABEL[lang]}
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-4">
          {LOGOS.map((l) => (
            <li key={l.name} className="flex items-center justify-center h-12 px-5 rounded-xl bg-white">
              {l.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.src} alt={l.name} className={`${l.h} w-auto`} loading="lazy" />
              ) : (
                <span className={`${l.color} text-lg font-bold tracking-tight`}>{l.name}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="section-divider absolute bottom-0 left-0 right-0" />
    </section>
  )
}
