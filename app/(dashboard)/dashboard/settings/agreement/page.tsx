import { createClient } from '@/lib/supabase/server'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { getEffectivePlan } from '@/lib/plan/effective-plan'
import AgreementSettings from './AgreementSettings'
import { getDashLang } from '@/lib/i18n/dashboard-server'

export default async function AgreementSettingsPage() {
  const { tenantId } = await requireTenantId()
  const supabase = await createClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('name, brand_name, plan, complimentary_access, trial_started_at, logo_url, primary_color, company_address, company_phone, agreement_clauses, agreement_template_url')
    .eq('id', tenantId)
    .single()

  // Pass the effective plan so the custom-template gate respects free launch,
  // complimentary access and the free trial
  const tenantWithEffectivePlan = tenant
    ? { ...tenant, plan: getEffectivePlan(tenant) }
    : null

  const lang = await getDashLang()

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-white font-bold text-xl">{lang === 'es' ? 'Contrato de alquiler' : 'Rental Agreement'}</h2>
        <p className="text-white/40 text-sm mt-1">
          {lang === 'es'
            ? 'El contrato que firma cada cliente: tus datos, tus reglas y cómo enviarlo.'
            : 'The agreement every customer signs: your details, your rules, and how to send it.'}
        </p>
      </div>
      <AgreementSettings tenant={tenantWithEffectivePlan as any} lang={lang} />
    </div>
  )
}
