'use server'

import { revalidatePath } from 'next/cache'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { validateTaxInput, type TaxFormInput } from '@/lib/pricing/tax-input'

function refresh() {
  revalidatePath('/dashboard/settings/taxes')
  revalidatePath('/dashboard/finance/taxes')
  revalidatePath('/dashboard/bookings')
}

export async function createTax(input: TaxFormInput): Promise<{ error: string | null }> {
  const { supabase, tenantId } = await requireTenantId()
  const checked = validateTaxInput(input)
  if (!checked.ok) return { error: checked.error }

  const { error } = await supabase.from('tax_settings').insert({ ...checked.row, tenant_id: tenantId })
  if (error) return { error: error.message }
  refresh()
  return { error: null }
}

export async function updateTax(id: string, input: TaxFormInput): Promise<{ error: string | null }> {
  const { supabase, tenantId } = await requireTenantId()
  const checked = validateTaxInput(input)
  if (!checked.ok) return { error: checked.error }

  const { error } = await supabase
    .from('tax_settings')
    .update({ ...checked.row, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', tenantId)
  if (error) return { error: error.message }
  refresh()
  return { error: null }
}

export async function setTaxActive(id: string, isActive: boolean): Promise<{ error: string | null }> {
  const { supabase, tenantId } = await requireTenantId()
  const { error } = await supabase
    .from('tax_settings')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', tenantId)
  if (error) return { error: error.message }
  refresh()
  return { error: null }
}

export async function deleteTax(id: string): Promise<{ error: string | null }> {
  const { supabase, tenantId } = await requireTenantId()
  const { error } = await supabase
    .from('tax_settings')
    .delete()
    .eq('id', id)
    .eq('tenant_id', tenantId)
  if (error) return { error: error.message }
  refresh()
  return { error: null }
}
