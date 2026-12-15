'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import type { Transaction } from '@/lib/supabase/types'
import { RECEIPTS_BUCKET } from '@/lib/expenses/receipts'
import {
  expenseReminderNote,
  hasReminder,
  REMINDER_CATEGORIES,
  type ExpenseReminderInput,
} from '@/lib/maintenance/expense-reminder'
import { GENERAL_SERVICE_TYPE } from '@/lib/maintenance/reminders'

async function getTenantId(): Promise<string> {
  const { tenantId } = await requireTenantId()
  return tenantId
}

type SupabaseServer = Awaited<ReturnType<typeof createClient>>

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
): Promise<{ error: string | null; id?: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  if (!isValidReceiptPath(data.receipt_path, tenantId)) return { error: 'Invalid receipt file.' }
  const { data: created, error } = await supabase
    .from('transactions')
    .insert({ ...data, tenant_id: tenantId })
    .select('id')
    .single()
  revalidatePath('/dashboard/finance/expenses')
  revalidatePath('/dashboard/maintenance')
  return { error: error?.message ?? null, id: created?.id ?? null }
}

export async function updateTransaction(
  id: string,
  data: Partial<Omit<Transaction, 'id' | 'tenant_id'>>
): Promise<{ error: string | null }> {
  const supabase = await createClient()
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
  const supabase = await createClient()
  const tenantId = await getTenantId()

  // Generated rows would be recreated by the next sync — point to the source instead.
  const { data: row } = await supabase.from('transactions').select('source_key, receipt_path').eq('id', id).eq('tenant_id', tenantId).maybeSingle()
  if (row?.source_key?.startsWith('loan:')) {
    return { error: 'This loan payment comes from the car’s financing. Edit the loan on the vehicle page instead.' }
  }
  if (row?.source_key?.startsWith('rec:')) {
    return { error: 'This was created by a recurring expense. Edit or stop it under Expenses → Recurring.' }
  }
  if (row?.source_key?.startsWith('external-car:')) {
    return { error: 'This is the cost of a booking on a rented-in car. Change the car’s daily cost on its vehicle page, or cancel the booking.' }
  }

  const { error } = await supabase.from('transactions').delete().eq('id', id).eq('tenant_id', tenantId)
  if (!error) {
    await removeReceipt(supabase, row?.receipt_path)
    // Its next-service reminder, if any, goes with it.
    await supabase.from('car_services').delete().eq('tenant_id', tenantId).eq('notes', expenseReminderNote(id))
  }
  revalidatePath('/dashboard/finance/expenses')
  revalidatePath('/dashboard/maintenance')
  return { error: error?.message ?? null }
}

export async function bulkCreateTransactions(
  data: Omit<Transaction, 'id' | 'tenant_id'>[]
): Promise<{ count: number; error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  
  const payload = data.map(item => ({ ...item, tenant_id: tenantId }))
  const { data: inserted, error } = await supabase.from('transactions').insert(payload).select('id')
  
  revalidatePath('/dashboard/finance/expenses')
  revalidatePath('/dashboard/maintenance')
  return { count: inserted?.length || 0, error: error?.message ?? null }
}


/** The next-service reminder saved with an expense, if any. */
export async function getExpenseReminder(expenseId: string): Promise<ExpenseReminderInput | null> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { data } = await supabase
    .from('car_services')
    .select('mileage, next_service_date, next_service_mileage')
    .eq('tenant_id', tenantId)
    .eq('notes', expenseReminderNote(expenseId))
    .maybeSingle()
  return data ?? null
}

/**
 * Saves, changes or removes the next-service reminder of a maintenance or
 * repair expense. The reminder is a car_services row with no cost, so the
 * maintenance trigger never creates a second expense for it.
 */
export async function saveExpenseReminder(
  expenseId: string,
  reminder: ExpenseReminderInput
): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const note = expenseReminderNote(expenseId)

  const { data: expense } = await supabase
    .from('transactions')
    .select('id, car_id, category, transaction_date, description')
    .eq('id', expenseId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!expense) return { error: 'Expense not found.' }

  const { data: existing } = await supabase
    .from('car_services')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('notes', note)
    .maybeSingle()

  const wanted = expense.car_id != null && REMINDER_CATEGORIES.has(expense.category ?? '') && hasReminder(reminder)
  let error: string | null = null

  if (!wanted) {
    if (existing) {
      const res = await supabase.from('car_services').delete().eq('id', existing.id).eq('tenant_id', tenantId)
      error = res.error?.message ?? null
    }
  } else {
    const row = {
      car_id: expense.car_id,
      service_date: expense.transaction_date,
      service_type: expense.category === 'repair' ? 'repair' : GENERAL_SERVICE_TYPE,
      description: expense.description,
      mileage: reminder.mileage,
      next_service_date: reminder.next_service_date,
      next_service_mileage: reminder.next_service_mileage,
      cost: null,
      notes: note,
    }
    const res = existing
      ? await supabase.from('car_services').update(row).eq('id', existing.id).eq('tenant_id', tenantId)
      : await supabase.from('car_services').insert({ ...row, tenant_id: tenantId })
    error = res.error?.message ?? null

    // Keep the car's odometer current when the service mileage is higher.
    if (!error && reminder.mileage != null && reminder.mileage > 0) {
      const { data: car } = await supabase.from('cars').select('mileage').eq('id', expense.car_id).eq('tenant_id', tenantId).maybeSingle()
      if (car && (car.mileage == null || reminder.mileage > car.mileage)) {
        await supabase.from('cars').update({ mileage: reminder.mileage }).eq('id', expense.car_id).eq('tenant_id', tenantId)
      }
    }
  }

  revalidatePath('/dashboard/maintenance')
  revalidatePath('/dashboard')
  return { error }
}
