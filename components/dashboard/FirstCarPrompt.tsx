import Link from 'next/link'
import type { DashLang } from '@/lib/i18n/dashboard'

const TEXT = {
  en: {
    title: 'Start with your first car',
    body: 'Make, model and a daily rate are enough to get going. Paste the VIN to fill in the rest, and add photos whenever you like. Your booking site lists the car as soon as you save it.',
    cta: 'Add your first car',
    sample: 'We added a sample Audi A3 so you can look around: open it in Fleet or make a test booking. Renters never see it, and it goes away when you add your own car.',
    turo: 'Rent on Turo too?',
    turoLink: 'Import your Turo trips',
    turoEnd: 'and your Turo cars come in with them.',
  },
  es: {
    title: 'Empieza por tu primer auto',
    body: 'Con marca, modelo y precio por día alcanza para arrancar. Pega el VIN para completar el resto y agrega fotos cuando quieras. Tu página de reservas muestra el auto apenas lo guardas.',
    cta: 'Agregar mi primer auto',
    sample: 'Te agregamos un Audi A3 de ejemplo para que recorras todo: ábrelo en Flota o haz una reserva de prueba. Tus clientes no lo ven y se borra cuando agregas tu propio auto.',
    turo: '¿También rentas en Turo?',
    turoLink: 'Importa tus viajes de Turo',
    turoEnd: 'y tus autos de Turo entran con ellos.',
  },
}

/** Shown on the overview while the account has no cars: the one step everything else waits on. */
export default function FirstCarPrompt({ lang = 'en', hasSampleCar = false }: { lang?: DashLang; hasSampleCar?: boolean }) {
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
        {hasSampleCar && <p className="text-sm text-white/60 mt-2 max-w-2xl">{t.sample}</p>}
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
