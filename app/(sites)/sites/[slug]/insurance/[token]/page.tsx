import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { loadInsuranceReservation } from '@/lib/insurance/load'
import { loadBonzahSettings } from '@/lib/insurance/bonzah'
import InsuranceForm, { type InsuranceLang } from './InsuranceForm'

export const dynamic = 'force-dynamic'

// A personal link: keep it out of search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } }

interface Props {
  params: Promise<{ slug: string; token: string }>
  searchParams: Promise<{ lang?: string }>
}

async function pickLang(param?: string): Promise<InsuranceLang> {
  if (param === 'es' || param === 'en') return param
  const first = ((await headers()).get('accept-language') ?? '').split(',')[0]?.trim().toLowerCase() ?? ''
  return first.startsWith('es') ? 'es' : 'en'
}

function Message({ text }: { text: string }) {
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-sm p-8 max-w-sm w-full text-center">
        <p className="text-gray-700 font-semibold">{text}</p>
      </div>
    </div>
  )
}

export default async function InsurancePage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const lang = await pickLang(searchParams.lang)
  const supabase = createAdminClient()
  const { reservation, open } = await loadInsuranceReservation(supabase, params.token)

  if (!reservation) {
    return <Message text={lang === 'es' ? 'Este enlace ya no es válido.' : 'This link is no longer valid.'} />
  }

  const [{ data: tenant }, { data: car }] = await Promise.all([
    supabase
      .from('tenants')
      .select('name, brand_name, slug, logo_url, primary_color')
      .eq('id', reservation.tenant_id)
      .maybeSingle(),
    reservation.car_id
      ? supabase.from('cars').select('make, model, model_full').eq('id', reservation.car_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  // The link must be opened on its own company's site.
  if (!tenant || tenant.slug !== params.slug) {
    return <Message text={lang === 'es' ? 'Este enlace ya no es válido.' : 'This link is no longer valid.'} />
  }
  if (!open) {
    return (
      <Message
        text={lang === 'es' ? 'Esta reserva ya no acepta cambios.' : 'This booking no longer accepts changes.'}
      />
    )
  }

  // Bonzah (referral) only for companies that offer it; read apart so the page
  // still works if those columns are missing.
  const bonzahSettings = await loadBonzahSettings(supabase, reservation.tenant_id)
  let bonzah: { url: string; policyNumber: string; requested: boolean } | null = null
  if (bonzahSettings.enabled) {
    const { data: bz } = await supabase
      .from('reservations')
      .select('bonzah_requested, bonzah_policy_number')
      .eq('id', reservation.id)
      .maybeSingle()
    bonzah = {
      url: bonzahSettings.url,
      policyNumber: (bz?.bonzah_policy_number as string | null) || '',
      requested: bz?.bonzah_requested === true,
    }
  }

  return (
    <InsuranceForm
      lang={lang}
      token={params.token}
      tenantName={tenant.brand_name || tenant.name || 'Your rental company'}
      tenantLogoUrl={tenant.logo_url}
      accentColor={tenant.primary_color || '#00d2ff'}
      customerName={reservation.customer_name || ''}
      carName={car ? carDisplayName(car) || '' : ''}
      pickupDate={reservation.pickup_date}
      returnDate={reservation.return_date}
      initial={{
        provider: reservation.insurance_provider || '',
        policyNumber: reservation.insurance_policy_number || '',
        expirationDate: reservation.insurance_expiration_date || '',
      }}
      alreadySent={!!reservation.insurance_provider && !!reservation.insurance_policy_number}
      bonzah={bonzah}
    />
  )
}
