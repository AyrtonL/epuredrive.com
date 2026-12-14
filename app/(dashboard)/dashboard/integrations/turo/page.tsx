import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { isFeatureEnabled } from '@/lib/supabase/feature-flags'
import PageHeader from '@/components/dashboard/PageHeader'
import FeedManager from './FeedManager'
import TuroCsvImport from './TuroCsvImport'
import { getDashLang } from '@/lib/i18n/dashboard-server'

const TEXT = {
  en: {
    description: 'Connect the inbox where Turo and Upcar send you their emails. Your bookings stay up to date without typing them in.',
    whatTitle: 'What it does',
    what: [
      'New trip: creates the booking on the right car.',
      'Guest changes the trip: updates the dates, times and your earnings.',
      'Guest cancels: marks the booking as cancelled.',
    ],
    savesTitle: 'What it saves',
    saves: [
      'Guest name, car, pickup and return dates and times, and what you earn.',
      'Upcar emails also include the guest phone and birth date, and those are saved too.',
      'Turo emails do not include the guest phone or email, so add them in the booking if you need them.',
    ],
    off: 'Turo sync is not on',
    offBody: 'Turo sync is not on for your account. Contact support to turn it on.',
  },
  es: {
    description: 'Conecta el correo donde Turo y Upcar te mandan sus emails. Tus reservas se mantienen al día sin cargarlas a mano.',
    whatTitle: 'Qué hace',
    what: [
      'Viaje nuevo: crea la reserva en el auto que corresponde.',
      'El huésped cambia el viaje: actualiza fechas, horas y lo que ganas.',
      'El huésped cancela: marca la reserva como cancelada.',
    ],
    savesTitle: 'Qué datos guarda',
    saves: [
      'Nombre del huésped, auto, fechas y horas de entrega y devolución, y lo que ganas.',
      'Los emails de Upcar traen además el teléfono y la fecha de nacimiento del huésped, y también se guardan.',
      'Los emails de Turo no traen el teléfono ni el email del huésped, así que agrégalos en la reserva si los necesitas.',
    ],
    off: 'La sincronización con Turo no está activa',
    offBody: 'La sincronización con Turo no está activa en tu cuenta. Escríbenos para activarla.',
  },
}

export default async function TuroSyncPage() {
  const { supabase, tenantId } = await requireTenantId()
  const lang = await getDashLang()
  const t = TEXT[lang]

  const turoEnabled = await isFeatureEnabled(tenantId, 'turo_sync')

  if (!turoEnabled) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <PageHeader title="Turo" description={t.description} />
        <TuroCsvImport lang={lang} />
        <div className="glass border border-white/[0.06] rounded-3xl p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-5">
            <svg className="w-7 h-7 text-white/20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
            </svg>
          </div>
          <h3 className="text-white font-bold text-lg mb-2">{t.off}</h3>
          <p className="text-white/40 text-sm max-w-md mx-auto">{t.offBody}</p>
        </div>
      </div>
    )
  }

  const { data: syncs } = await supabase.from('turo_email_syncs').select('*').eq('tenant_id', tenantId).single()

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader title="Turo" description={t.description} />
      <FeedManager sync={syncs} tenantId={tenantId} />
      <TuroCsvImport lang={lang} />
      <div className="grid md:grid-cols-2 gap-4">
        {[
          { title: t.whatTitle, items: t.what },
          { title: t.savesTitle, items: t.saves },
        ].map((card) => (
          <div key={card.title} className="glass border border-white/10 rounded-3xl p-6">
            <h3 className="text-white font-bold text-sm mb-3">{card.title}</h3>
            <ul className="space-y-2">
              {card.items.map((item) => (
                <li key={item} className="flex gap-2.5 text-sm text-white/60 leading-relaxed">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-white/40 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
