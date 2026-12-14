// app/dashboard/integrations/page.tsx
//
// One page for every integration. The side menu used to list each one; now it
// has a single "Integrations" link that lands here.
import Link from 'next/link'
import Image from 'next/image'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { getFeatureFlags } from '@/lib/supabase/feature-flags'
import PageHeader from '@/components/dashboard/PageHeader'
import { INTEGRATIONS, flagHiddenLabels } from '@/lib/navigation/dashboard-nav'
import { getDashLang } from '@/lib/i18n/dashboard-server'

const TEXT = {
  en: {
    title: 'Integrations',
    description: 'Connect the tools you already use. Each one has its own page.',
    open: 'Open',
    upgrade: 'Upgrade to use',
    about: {
      Turo: 'Bring Turo bookings, changes and cancellations in automatically.',
      QuickBooks: 'Send income and expenses to your books.',
      Bouncie: 'Live location, trips and mileage from each car.',
      'Google Calendar': 'See every pickup and return in your calendar.',
    } as Record<string, string>,
  },
  es: {
    title: 'Integraciones',
    description: 'Conecta las herramientas que ya usas. Cada una tiene su propia página.',
    open: 'Abrir',
    upgrade: 'Mejora tu plan para usarla',
    about: {
      Turo: 'Trae las reservas, cambios y cancelaciones de Turo automáticamente.',
      QuickBooks: 'Envía ingresos y gastos a tu contabilidad.',
      Bouncie: 'Ubicación en vivo, viajes y millaje de cada auto.',
      'Google Calendar': 'Ve cada entrega y devolución en tu calendario.',
    } as Record<string, string>,
  },
}

export default async function IntegrationsPage() {
  const { tenantId } = await requireTenantId()
  const lang = await getDashLang()
  const t = TEXT[lang]
  const flags = await getFeatureFlags(tenantId, ['turo_sync', 'quickbooks_sync', 'bouncie_telematics'])
  const locked = new Set(flagHiddenLabels(flags))

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader title={t.title} description={t.description} />
      <ul className="grid sm:grid-cols-2 gap-4">
        {INTEGRATIONS.map((i) => {
          const isLocked = locked.has(i.label)
          return (
            <li key={i.href}>
              <Link
                href={isLocked ? '/dashboard/settings/billing' : i.href}
                className="h-full flex items-start gap-4 glass rounded-2xl border border-white/[0.10] p-5 hover:border-white/25 hover:bg-white/[0.04] transition-colors"
              >
                <span className="w-14 h-14 rounded-xl bg-white flex items-center justify-center shrink-0 p-2.5">
                  <Image src={i.logo.src} alt="" width={i.logo.width} height={i.logo.height} className="max-h-full w-auto object-contain" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-white font-semibold">{i.label}</span>
                  <span className="block text-[13px] text-white/60 mt-0.5">{t.about[i.label]}</span>
                  <span className={`inline-block mt-3 text-[12px] font-semibold ${isLocked ? 'text-amber-300/90' : 'text-white/80'}`}>
                    {isLocked ? t.upgrade : t.open} &rarr;
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
