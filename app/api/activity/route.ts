/**
 * POST /api/activity — records that the caller's company used the dashboard.
 *
 * Called by components/dashboard/ActivityPing.tsx (throttled client side).
 * tenant_id always comes from the caller's profile, never from the request.
 * Superuser visits are skipped. Throttled again in the database
 * (record_tenant_activity), and failures never reach the user.
 */

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { shouldRecordActivity } from '@/lib/tenant/activity'

export const dynamic = 'force-dynamic'

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id, role')
    .eq('id', user.id)
    .maybeSingle()

  if (!shouldRecordActivity(profile?.role, profile?.tenant_id)) {
    return new NextResponse(null, { status: 204 })
  }

  try {
    const { error } = await createAdminClient().rpc('record_tenant_activity', {
      p_tenant_id: profile!.tenant_id,
    })
    if (error) console.error('[activity] record failed', error.message)
  } catch (err) {
    console.error('[activity] record failed', err instanceof Error ? err.message : err)
  }

  return new NextResponse(null, { status: 204 })
}
