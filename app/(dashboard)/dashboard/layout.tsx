// app/dashboard/layout.tsx
import type { Metadata, Viewport } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { headers } from 'next/headers'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getFeatureFlags } from '@/lib/supabase/feature-flags'
import { getEffectivePlan, type PlanAccess } from '@/lib/plan/effective-plan'
import { provisionTenantForUser } from '@/lib/tenant/provision-tenant'
import Sidebar from '@/components/dashboard/Sidebar'
import HelpButton from '@/components/dashboard/HelpButton'
import { ToastProvider } from '@/components/ui/Toast'
import SignUpCompleteTracker from '@/components/analytics/SignUpCompleteTracker'
import { notifyInviterOnFirstLogin } from '@/lib/team/invite-notifier'
import ServiceWorkerRegister from '@/components/dashboard/ServiceWorkerRegister'
import ActivityPing from '@/components/dashboard/ActivityPing'
import { shouldRecordActivity } from '@/lib/tenant/activity'
import { DashboardProvider } from '@/components/dashboard/DashboardContext'
import { getDashLang } from '@/lib/i18n/dashboard-server'

// Installable app (PWA): lets operators add the dashboard to their phone's
// home screen and open it full-screen, without browser chrome.
export const metadata: Metadata = {
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'éPure Drive',
    statusBarStyle: 'black',
  },
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
}

// Routes gated by the `bouncie_telematics` feature flag. When the flag is off
// for the tenant, access is redirected to billing with an upgrade banner.
function isTelematicsGatedPath(pathname: string): boolean {
  return (
    pathname.startsWith('/dashboard/telematics') ||
    pathname === '/dashboard/integrations/bouncie'
  )
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const user = await getAuthUser()

  if (!user) redirect('/login')

  const PROFILE_FIELDS = 'role, tenant_id, full_name, invited_by_user_id, invite_accepted_notified_at'
  let { data: initialProfile, error: profileError } = await supabase
    .from('profiles')
    .select(PROFILE_FIELDS)
    .eq('id', user.id)
    .maybeSingle()

  // A failed read (e.g. mid token refresh) is NOT "this user has no tenant".
  // Re-read server-side instead of falling into the self-heal below, which on
  // 2026-10-13 re-provisioned an existing user into a new empty tenant.
  if (profileError || !initialProfile) {
    if (profileError) console.error('[dashboard layout] profile read failed, retrying with admin client', profileError.message)
    const retry = await createAdminClient().from('profiles').select(PROFILE_FIELDS).eq('id', user.id).maybeSingle()
    initialProfile = retry.data
    profileError = retry.error
  }

  // Self-heal: signup-time tenant provisioning can fail after the auth
  // account is already confirmed, leaving the user with no tenant_id and no
  // way to retry. Rather than dead-ending on "Profile Incomplete", retry
  // provisioning here on every dashboard load until it succeeds.
  let profile = initialProfile
  // Only when the profile was read successfully and truly has no tenant.
  if (!profileError && !profile?.tenant_id) {
    const provisionedTenantId = await provisionTenantForUser(
      user.id,
      user.email,
      (user.user_metadata ?? {}) as Record<string, unknown>
    )
    if (provisionedTenantId) {
      profile = {
        role: profile?.role ?? null,
        full_name: profile?.full_name ?? null,
        invited_by_user_id: profile?.invited_by_user_id ?? null,
        invite_accepted_notified_at: profile?.invite_accepted_notified_at ?? null,
        tenant_id: provisionedTenantId,
      }
    }
  }

  if (profile?.invited_by_user_id && !profile?.invite_accepted_notified_at) {
    notifyInviterOnFirstLogin({
      memberUserId: user.id,
      memberEmail: user.email ?? '',
      memberName: profile.full_name ?? '',
      inviterUserId: profile.invited_by_user_id,
      role: profile.role ?? 'staff',
      tenantId: profile.tenant_id ?? '',
    }).catch(() => {})
  }

  // Fetch tenant plan, branding, and feature flags (only if user has a tenant)
  let planAccess: PlanAccess = { plan: 'free' }
  let featureFlags: Record<string, boolean> = {}
  let tenantName: string | null = null
  let tenantLogoUrl: string | null = null

  if (profile?.tenant_id) {
    const [{ data: tenant }, flags] = await Promise.all([
      supabase
        .from('tenants')
        .select('plan, complimentary_access, trial_started_at, name, brand_name, logo_url')
        .eq('id', profile.tenant_id)
        .single(),
      getFeatureFlags(profile.tenant_id, ['turo_sync', 'quickbooks_sync', 'custom_domains', 'api_access', 'webhooks', 'bouncie_telematics']),
    ])
    planAccess = tenant ?? { plan: 'free' }
    tenantName = tenant?.brand_name || tenant?.name || null
    tenantLogoUrl = tenant?.logo_url || null
    featureFlags = flags

    // Gate telematics + Bouncie integration routes behind feature flag.
    // Middleware already forwards the request path via x-pathname so we
    // can branch server-side without touching edge auth.
    const hdrs = await headers()
    const pathname = hdrs.get('x-pathname') ?? ''
    if (isTelematicsGatedPath(pathname) && !featureFlags['bouncie_telematics']) {
      redirect('/dashboard/settings/billing?upgrade=telematics')
    }
  }

  const lang = await getDashLang()

  return (
    <DashboardProvider value={{ lang, role: profile?.role ?? null, featureFlags }}>
    <ToastProvider>
    <div className="bg-background text-primary min-h-screen selection:bg-white/30 selection:text-white">
      <Suspense fallback={null}>
        <SignUpCompleteTracker />
      </Suspense>
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar email={user.email ?? ''} role={profile?.role ?? null} name={profile?.full_name ?? null} tenantName={tenantName} tenantLogoUrl={tenantLogoUrl} featureFlags={featureFlags} lang={lang} />
        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden pt-20 px-4 pb-36 sm:px-6 md:pt-10 md:px-10 md:pb-10 lg:px-12 lg:pb-12 relative z-0 bg-dot-pattern">
          <div className="absolute top-0 right-0 w-[700px] h-[700px] bg-hero-glow opacity-35 -z-10 pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 w-[500px] h-[500px] bg-hero-glow opacity-10 -z-10 pointer-events-none" />
          <Suspense fallback={<DashboardPageSkeleton />}>
            <div className="animate-fade-in">
              {children}
            </div>
          </Suspense>
        </main>
      </div>
      <HelpButton plan={getEffectivePlan(planAccess)} />
      <ServiceWorkerRegister />
      {shouldRecordActivity(profile?.role, profile?.tenant_id) && <ActivityPing />}
    </div>
    </ToastProvider>
    </DashboardProvider>
  )
}

function DashboardPageSkeleton() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-48 bg-white/5 rounded-lg" />
        <div className="h-4 w-72 bg-white/5 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white/5 border border-white/5 rounded-2xl p-6 space-y-3">
            <div className="h-3 w-20 bg-white/5 rounded" />
            <div className="h-8 w-24 bg-white/5 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="bg-white/5 border border-white/5 rounded-2xl p-6 space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="h-10 w-10 bg-white/5 rounded-xl flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 bg-white/5 rounded" />
              <div className="h-3 w-1/2 bg-white/5 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
