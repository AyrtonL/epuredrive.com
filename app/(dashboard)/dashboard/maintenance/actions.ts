'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import type { CarService } from '@/lib/supabase/types'

async function getTenantId(): Promise<string> {
  const { tenantId } = await requireTenantId()
  return tenantId
}

export async function createService(
  data: Omit<CarService, 'id' | 'tenant_id' | 'created_at'>
): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { error } = await supabase.from('car_services').insert({ ...data, tenant_id: tenantId })
  revalidatePath('/dashboard/maintenance')
  revalidatePath('/dashboard')
  return { error: error?.message ?? null }
}

export async function updateService(
  id: string,
  data: Partial<Omit<CarService, 'id' | 'tenant_id' | 'created_at'>>
): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { error } = await supabase.from('car_services').update(data).eq('id', id).eq('tenant_id', tenantId)
  revalidatePath('/dashboard/maintenance')
  revalidatePath('/dashboard')
  return { error: error?.message ?? null }
}

export async function deleteService(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { error } = await supabase.from('car_services').delete().eq('id', id).eq('tenant_id', tenantId)
  revalidatePath('/dashboard/maintenance')
  revalidatePath('/dashboard')
  return { error: error?.message ?? null }
}

export async function updateCarMileage(
  carId: number,
  mileage: number
): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { error } = await supabase.from('cars').update({ mileage }).eq('id', carId).eq('tenant_id', tenantId)
  revalidatePath('/dashboard/maintenance')
  revalidatePath('/dashboard/fleet')
  return { error: error?.message ?? null }
}
