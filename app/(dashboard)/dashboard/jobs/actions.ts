'use server'

import { revalidatePath } from 'next/cache'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { getAuthUser } from '@/lib/supabase/server'
import { isJobKind, type JobKind } from '@/lib/jobs/build'

const PATH = '/dashboard/jobs'

type Result = { error: string | null }

/** The reservation behind a job, checked against the signed-in tenant. */
async function jobContext(reservationId: string, kind: JobKind) {
  const { supabase, tenantId } = await requireTenantId()
  const user = await getAuthUser()
  if (!user) return { ok: false as const, error: 'Sign in again.' }
  if (!isJobKind(kind) || typeof reservationId !== 'string' || !reservationId) {
    return { ok: false as const, error: 'Job not found' }
  }
  const { data: res } = await supabase
    .from('reservations')
    .select('id, pickup_date, return_date')
    .eq('id', reservationId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!res) return { ok: false as const, error: 'Job not found' }
  const jobDate = kind === 'pickup' ? res.pickup_date : res.return_date
  if (!jobDate) return { ok: false as const, error: 'This booking has no date for that job.' }
  return { ok: true as const, supabase, tenantId, userId: user.id, jobDate: String(jobDate).slice(0, 10) }
}

/** Give a job to a team member, or to nobody (null). */
export async function assignJob(reservationId: string, kind: JobKind, assignedTo: string | null): Promise<Result> {
  const ctx = await jobContext(reservationId, kind)
  if (!ctx.ok) return { error: ctx.error }
  if (assignedTo) {
    const { data: member } = await ctx.supabase
      .from('profiles')
      .select('id')
      .eq('id', assignedTo)
      .eq('tenant_id', ctx.tenantId)
      .maybeSingle()
    if (!member) return { error: 'That person is not on your team.' }
  }
  const { error } = await ctx.supabase.from('team_jobs').upsert(
    {
      tenant_id: ctx.tenantId,
      reservation_id: reservationId,
      kind,
      job_date: ctx.jobDate,
      assigned_to: assignedTo || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'reservation_id,kind' },
  )
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}

/** Mark a job done (by the signed-in person) or not done. */
export async function setJobDone(reservationId: string, kind: JobKind, done: boolean): Promise<Result> {
  const ctx = await jobContext(reservationId, kind)
  if (!ctx.ok) return { error: ctx.error }
  const { error } = await ctx.supabase.from('team_jobs').upsert(
    {
      tenant_id: ctx.tenantId,
      reservation_id: reservationId,
      kind,
      job_date: ctx.jobDate,
      done_at: done ? new Date().toISOString() : null,
      done_by: done ? ctx.userId : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'reservation_id,kind' },
  )
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}
