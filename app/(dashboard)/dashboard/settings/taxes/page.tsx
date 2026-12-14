import { cookies, headers } from 'next/headers'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import PageHeader from '@/components/dashboard/PageHeader'
import { DASH_LANG_COOKIE, pickDashLang } from '@/lib/i18n/dashboard'
import TaxesManager from './TaxesManager'
import type { TaxSetting } from '@/lib/supabase/types'

export default async function TaxSettingsPage() {
  const { supabase, tenantId } = await requireTenantId()
  const lang = pickDashLang((await cookies()).get(DASH_LANG_COOKIE)?.value, (await headers()).get('accept-language'))

  const { data } = await supabase
    .from('tax_settings')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at')

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in pb-32">
      <PageHeader
        title={lang === 'es' ? 'Impuestos' : 'Taxes'}
        description={
          lang === 'es'
            ? 'Agrega el sales tax y cualquier otro impuesto o cargo que debas cobrar. Se suman aparte al precio de cada reserva: en tu sitio, en el cobro con tarjeta, en el contrato y en los reportes.'
            : 'Add sales tax and any other tax or fee you have to charge. They are added on top of each booking: on your site, in the card payment, on the agreement and in reports.'
        }
      />
      <TaxesManager taxes={(data as TaxSetting[]) ?? []} />
    </div>
  )
}
