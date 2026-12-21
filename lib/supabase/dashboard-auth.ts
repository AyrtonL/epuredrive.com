import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient, getAuthUser } from './server'

export const DASHBOARD_PROFILE_FIELDS = 'role, tenant_id, full_name, invited_by_user_id, invite_accepted_notified_at'

/**
 * One profiles read per request, shared by the dashboard layout and
 * requireTenantId(). The layout and the page render at the same time, so
 * without this every dashboard load ran the same profile query twice in
 * parallel against the database.
 */
export const getDashboardProfile = cache(async (userId: string) => {
  const supabase = await createClient()
  return supabase
    .from('profiles')
    .select(DASHBOARD_PROFILE_FIELDS)
    .eq('id', userId)
    .maybeSingle()
})

/**
 * Fetches the authenticated user's tenant_id for dashboard pages.
 * - Redirects to /login if not authenticated.
 * - If the user has no profile but has invite metadata (tenant_id + role in
 *   user_metadata), auto-creates the profile and returns the tenant_id.
 * - Redirects to /dashboard/settings if profile is still incomplete after that.
 */
export async function requireTenantId(): Promise<{ supabase: Awaited<ReturnType<typeof createClient>>; tenantId: string }> {
  const supabase = await createClient()
  const user = await getAuthUser()

  if (!user) redirect('/login')

  let { data: profile, error: profileError } = await getDashboardProfile(user.id)
  // The shared read failed (not "no row"): read again rather than treat the
  // user as having no profile, same as before the read was shared.
  if (profileError) {
    const retry = await supabase.from('profiles').select(DASHBOARD_PROFILE_FIELDS).eq('id', user.id).maybeSingle()
    profile = retry.data
  }

  if (profile?.tenant_id) {
    // Force name collection for invited users who haven't completed onboarding
    if (!profile.full_name) redirect('/dashboard/onboarding')
    return { supabase, tenantId: profile.tenant_id }
  }

  // No profile yet — check if this is an invited user with metadata
  // Only trust user_metadata if the role is a known safe value (not admin via self-assignment)
  const meta = user.user_metadata as { tenant_id?: string; role?: string } | undefined
  const SAFE_INVITE_ROLES = ['admin', 'finance', 'staff']
  if (meta?.tenant_id && meta?.role && SAFE_INVITE_ROLES.includes(meta.role)) {
    // Verify tenant exists before creating the profile
    const { data: tenantCheck } = await supabase
      .from('tenants')
      .select('id')
      .eq('id', meta.tenant_id)
      .single()

    if (tenantCheck) {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          tenant_id: meta.tenant_id,
          role: meta.role,
          full_name: null, // Set during onboarding
        })

      if (!error) {
        redirect('/dashboard/onboarding')
      }
    }
  }

  // No profile and no invite metadata — send to settings to complete setup
  redirect('/dashboard/settings')
}
