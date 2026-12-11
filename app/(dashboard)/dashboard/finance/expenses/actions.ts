'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import type { Transaction } from '@/lib/supabase/types'
import { RECEIPTS_BUCKET } from '@/lib/expenses/receipts'

async function getTenantId(): Promise<string> {
  const { tenantId } = await requireTenantId()
  return tenantId
}

type SupabaseServer = ReturnType<typeof createClient>

// A receipt path must live in this tenant's folder of the private bucket.
function isValidReceiptPath(path: string | null | undefined, tenantId: string): boolean {
  return path == null || (path.startsWith(`${tenantId}/`) && !path.includes('..'))
}

async function removeReceipt(supabase: SupabaseServer, path: string | null | undefined): Promise<void> {
  if (!path) return
  const { error } = await supabase.storage.from(RECEIPTS_BUCKET).remove([path])
  if (error) console.error('[expenses] failed to remove receipt', path, error.message)
}

export async function createTransaction(
  data: Omit<Transaction, 'id' | 'tenant_id'>
): Promise<{ error: string | null }> {
  const supabase = createClient()
  const tenantId = await getTenantId()
  if (!isValidReceiptPath(data.receipt_path, tenantId)) return { error: 'Invalid receipt file.' }
  const { error } = await supabase.from('transactions').insert({ ...data, tenant_id: tenantId })
  revalidatePath('/dashboard/finance/expenses')
  revalidatePath('/dashboard/maintenance')
  return { error: error?.message ?? null }
}

export async function updateTransaction(
  id: string,
  data: Partial<Omit<Transaction, 'id' | 'tenant_id'>>
): Promise<{ error: string | null }> {
  const supabase = createClient()
  const tenantId = await getTenantId()
  if (!isValidReceiptPath(data.receipt_path, tenantId)) return { error: 'Invalid receipt file.' }

  const { data: before } = await supabase.from('transactions').select('receipt_path').eq('id', id).eq('tenant_id', tenantId).maybeSingle()
  const { error } = await supabase.from('transactions').update(data).eq('id', id).eq('tenant_id', tenantId)
  // Receipt replaced or removed → drop the old file once the row no longer points to it.
  if (!error && 'receipt_path' in data && before?.receipt_path && before.receipt_path !== data.receipt_path) {
    await removeReceipt(supabase, before.receipt_path)
  }
  revalidatePath('/dashboard/finance/expenses')
  revalidatePath('/dashboard/maintenance')
  return { error: error?.message ?? null }
}

export async function deleteTransaction(id: string): Promise<{ error: string | null }> {
  const supabase = createClient()
  const tenantId = await getTenantId()

  // Generated rows would be recreated by the next sync — point to the source instead.
  const { data: row } = await supabase.from('transactions').select('source_key, receipt_path').eq('id', id).eq('tenant_id', tenantId).maybeSingle()
  if (row?.source_key?.startsWith('loan:')) {
    return { error: 'This loan payment comes from the car’s financing. Edit the loan on the vehicle page instead.' }
  }
  if (row?.source_key?.startsWith('rec:')) {
    return { error: 'This was created by a recurring expense. Edit or stop it under Expenses → Recurring.' }
  }

  const { error } = await supabase.from('transactions').delete().eq('id', id).eq('tenant_id', tenantId)
  if (!error) await removeReceipt(supabase, row?.receipt_path)
  revalidatePath('/dashboard/finance/expenses')
  revalidatePath('/dashboard/maintenance')
  return { error: error?.message ?? null }
}

export async function bulkCreateTransactions(
  data: Omit<Transaction, 'id' | 'tenant_id'>[]
): Promise<{ count: number; error: string | null }> {
  const supabase = createClient()
  const tenantId = await getTenantId()
  
  const payload = data.map(item => ({ ...item, tenant_id: tenantId }))
  const { data: inserted, error } = await supabase.from('transactions').insert(payload).select('id')
  
  revalidatePath('/dashboard/finance/expenses')
  revalidatePath('/dashboard/maintenance')
  return { count: inserted?.length || 0, error: error?.message ?? null }
}

