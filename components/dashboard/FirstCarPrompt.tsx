import Link from 'next/link'
import type { DashLang } from '@/lib/i18n/dashboard'

const TEXT = {
  en: {
    title: 'Start with your first car',
    body: 'Make, model and a daily rate are enough to get going. Paste the VIN to fill in the rest, and add photos whenever you like. Your booking site lists the car as soon as you save it.',
    cta: 'Add your first car',
    turo: 'Rent on Turo too? Add your cars here, then',
    turoLink: 'connect Turo',
    turoEnd: 'and your trips will show up on their own.',
  },
  es: {
    title: 'Empieza por tu primer auto',
    body: 'Con marca, modelo y precio por día alcanza para arrancar. Pega el VIN para completar el resto y agrega fotos cuando quieras. Tu página de reservas muestra el auto apenas lo guardas.',
    cta: 'Agregar mi primer auto',
    turo: '¿También rentas en Turo? Agrega tus autos aquí y después',
    turoLink: 'conecta Turo',
    turoEnd: 'para que tus viajes aparezcan solos.',
  },
}

/** Shown on the overview while the account has no cars: the one step everything else waits on. */
export default function FirstCarPrompt({ lang = 'en' }: { lang?: DashLang }) {
  const t = TEXT[lang]
  return (
    <section
      aria-labelledby="first-car-title"
      className="rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-emerald-500/[0.10] to-white/[0.02] p-5 md:p-7 flex flex-col md:flex-row md:items-center gap-5 md:gap-8"
    >
      <div className="flex-1">
        <h2 id="first-car-title" className="text-xl font-bold text-white tracking-tight">
          {t.title}
        </h2>
        <p className="text-sm text-white/70 mt-2 max-w-2xl">{t.body}</p>
        <p className="text-xs text-white/50 mt-3">
          {t.turo}{' '}
          <Link href="/dashboard/integrations/turo" className="underline hover:text-white/80">
            {t.turoLink}
          </Link>{' '}
          {t.turoEnd}
        </p>
      </div>
      <Link
        href="/dashboard/fleet?new=1"
        className="self-start md:self-center shrink-0 bg-white text-black hover:bg-white/90 px-6 py-3 rounded-xl text-sm font-bold transition-all shadow-lg shadow-white/10"
      >
        {t.cta}
      </Link>
    </section>
  )
}
