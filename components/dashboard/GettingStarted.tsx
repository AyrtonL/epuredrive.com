import Link from 'next/link'
import type { DashLang } from '@/lib/i18n/dashboard'

const TEXT = {
  en: { title: 'Get your booking site ready', progress: (d: number, n: number) => `${d} of ${n} done. Finish these and renters can book and pay you online.`, bar: 'Setup progress', done: ' (done)' },
  es: { title: 'Deja lista tu página de reservas', progress: (d: number, n: number) => `${d} de ${n} listos. Termina estos pasos y tus clientes podrán reservar y pagarte online.`, bar: 'Progreso de la configuración', done: ' (listo)' },
}

export interface SetupStep {
  label: string
  hint: string
  href: string
  done: boolean
  external?: boolean
}

/**
 * Setup checklist for new accounts. Renders nothing once every step is done,
 * so established operators never see it.
 */
export default function GettingStarted({ steps, lang = 'en' }: { steps: SetupStep[]; lang?: DashLang }) {
  const t = TEXT[lang]
  const doneCount = steps.filter((s) => s.done).length
  if (doneCount === steps.length) return null
  const pct = Math.round((doneCount / steps.length) * 100)

  return (
    <section
      aria-labelledby="getting-started-title"
      className="rounded-2xl border border-white/[0.10] bg-gradient-to-b from-white/[0.05] to-white/[0.02] p-5 md:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <h2 id="getting-started-title" className="text-lg font-bold text-white tracking-tight">
            {t.title}
          </h2>
          <p className="text-sm text-white/60">
            {t.progress(doneCount, steps.length)}
          </p>
        </div>
        <div className="w-full sm:w-48">
          <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t.bar}>
            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      <ol className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link
              href={s.href}
              target={s.external ? '_blank' : undefined}
              className={`h-full flex items-start gap-3 rounded-xl border p-4 transition-colors ${
                s.done
                  ? 'border-emerald-400/20 bg-emerald-500/[0.05]'
                  : 'border-white/[0.10] bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
              }`}
            >
              <span
                className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                  s.done ? 'bg-emerald-400 text-black' : 'bg-white/[0.08] text-white/80 border border-white/[0.15]'
                }`}
                aria-hidden="true"
              >
                {s.done ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  i + 1
                )}
              </span>
              <span>
                <span className={`block text-sm font-semibold ${s.done ? 'text-white/60 line-through' : 'text-white'}`}>
                  {s.label}
                  <span className="sr-only">{s.done ? t.done : ''}</span>
                </span>
                <span className="block text-xs text-white/55 mt-0.5">{s.hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
