type Lang = 'en' | 'es'

const LABEL: Record<Lang, string> = {
  en: 'Works with the tools you already use',
  es: 'Funciona con las herramientas que ya usas',
}

// Logos render as white silhouettes so they read on the black page.
const LOGOS: { name: string; src?: string; h?: string }[] = [
  { name: 'Turo', src: '/assets/logos/turo.svg', h: 'h-5' },
  { name: 'Stripe' },
  { name: 'Square' },
  { name: 'QuickBooks', src: '/assets/logos/quickbooks.svg', h: 'h-6' },
  { name: 'Google Calendar', src: '/assets/logos/google-calendar.svg', h: 'h-7' },
  { name: 'Bouncie', src: '/assets/logos/bouncie.svg', h: 'h-4' },
  { name: 'WhatsApp' },
]

export default function LogoStrip({ lang = 'en' }: { lang?: Lang }) {
  return (
    <section className="relative bg-black py-12">
      <div className="section-divider absolute top-0 left-0 right-0" />
      <div className="max-w-5xl mx-auto px-6">
        <p className="text-center text-[11px] font-semibold tracking-[0.25em] text-grey uppercase mb-8">
          {LABEL[lang]}
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
          {LOGOS.map((l) => (
            <li key={l.name} className="flex items-center opacity-70 hover:opacity-100 transition-opacity">
              {l.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.src} alt={l.name} className={`${l.h} w-auto brightness-0 invert`} loading="lazy" />
              ) : (
                <span className="text-white text-lg font-bold tracking-tight">{l.name}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="section-divider absolute bottom-0 left-0 right-0" />
    </section>
  )
}
