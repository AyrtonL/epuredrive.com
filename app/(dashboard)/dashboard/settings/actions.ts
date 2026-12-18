'use server'

import { revalidatePath } from 'next/cache'
import { normalizeGoogleReviewUrl } from '@/lib/marketing/googleReview'
import { normalizeMetaPixelId } from '@/lib/marketing/metaPixelId'
import { createClient } from '@/lib/supabase/server'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { isFeatureEnabled } from '@/lib/supabase/feature-flags'
import { getEffectivePlan, isPlanAtLeast } from '@/lib/plan/effective-plan'
import { bonzahAvailable, isBonzahUrl } from '@/lib/insurance/bonzah'
import type { ExperiencePillar, HowItWorksStep } from '@/lib/supabase/types'

/** Minimum plan required for a tenant to configure a custom domain. Keep in sync with
 *  app/(dashboard)/dashboard/settings/domain/page.tsx's CUSTOM_DOMAIN_MIN_PLAN. */
const CUSTOM_DOMAIN_MIN_PLAN = 'pro'

async function getTenantId(): Promise<string> {
  const { tenantId } = await requireTenantId()
  return tenantId
}

async function syncNetlifyDomainAlias(oldSlug: string | null, newSlug: string): Promise<string | null> {
  const token = process.env.NETLIFY_AUTH_TOKEN
  const siteId = process.env.NETLIFY_SITE_ID
  if (!token || !siteId) {
    console.error('[syncNetlifyDomainAlias] Missing NETLIFY_AUTH_TOKEN or NETLIFY_SITE_ID')
    return 'Domain alias could not be registered: missing Netlify credentials'
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }

  const getRes = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}`, { headers, cache: 'no-store' })
  if (!getRes.ok) {
    console.error('[syncNetlifyDomainAlias] GET site failed:', getRes.status, await getRes.text())
    return `Domain alias could not be registered (Netlify error ${getRes.status})`
  }

  const site = await getRes.json().catch(() => null)
  const current = site?.domain_aliases
  // Never write back a list we couldn't read: it would drop every other company's address.
  if (!Array.isArray(current)) return 'Domain alias could not be registered (Netlify returned no alias list)'

  const oldAlias = oldSlug ? `${oldSlug}.epuredrive.com` : null
  const newAlias = `${newSlug}.epuredrive.com`

  const updated = (current as string[]).filter(a => a !== oldAlias)
  if (!updated.includes(newAlias)) updated.push(newAlias)

  const patchRes = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ domain_aliases: updated }),
  })
  if (!patchRes.ok) {
    console.error('[syncNetlifyDomainAlias] PATCH failed:', patchRes.status, await patchRes.text())
    return `Domain alias could not be registered (Netlify error ${patchRes.status})`
  }

  return null
}

export async function updateTenantBranding(data: {
  brand_name?: string | null
  primary_color?: string | null
  accent_color?: string | null
  logo_url?: string | null
  slug?: string | null
  tagline?: string | null
  description?: string | null
  hero_image_url?: string | null
  whatsapp_phone?: string | null
  /** Contact email: reply-to on emails to renters and owners. */
  owner_email?: string | null
  business_hours?: string | null
  google_review_url?: string | null
  meta_pixel_id?: string | null
  pickup_locations?: Array<{ label: string; address: string; note: string; fee: number; maps_query: string; delivery_to_customer?: boolean }>
  experience_pillars?: ExperiencePillar[] | null
  how_it_works?: HowItWorksStep[] | null
  site_theme?: 'dark' | 'light'
}): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()

  // Validate experience_pillars before writing
  if (data.experience_pillars != null) {
    const p = data.experience_pillars
    if (
      !Array.isArray(p) ||
      p.length !== 3 ||
      p.some(
        (item) =>
          typeof item.title !== 'string' ||
          typeof item.body !== 'string' ||
          item.title.length > 40 ||
          item.body.length > 160
      )
    ) {
      return { error: 'Invalid experience pillars: must be exactly 3 items, each with a title (≤40 chars) and body (≤160 chars).' }
    }
  }

  // Validate how_it_works before writing
  if (data.how_it_works != null) {
    const h = data.how_it_works
    if (
      !Array.isArray(h) ||
      h.length !== 3 ||
      h.some(
        (item) =>
          typeof item.icon !== 'string' ||
          typeof item.title !== 'string' ||
          typeof item.body !== 'string' ||
          item.icon.length > 4 ||
          item.title.length > 60 ||
          item.body.length > 200
      )
    ) {
      return { error: 'Invalid how it works steps: must be exactly 3 items, each with an icon (≤4 chars), title (≤60 chars) and body (≤200 chars).' }
    }
  }

  if (data.owner_email !== undefined) {
    const email = (data.owner_email ?? '').trim().toLowerCase()
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return { error: 'Enter a valid contact email, like you@company.com.' }
    }
    data = { ...data, owner_email: email || null }
  }

  if (data.google_review_url !== undefined) {
    const { url, error: urlError } = normalizeGoogleReviewUrl(data.google_review_url)
    if (urlError) return { error: urlError }
    data = { ...data, google_review_url: url }
  }

  if (data.meta_pixel_id !== undefined) {
    const { id, error: pixelError } = normalizeMetaPixelId(data.meta_pixel_id)
    if (pixelError) return { error: pixelError }
    data = { ...data, meta_pixel_id: id }
  }

  // If slug is changing, sync Netlify domain aliases
  if (data.slug) {
    const { data: current } = await supabase
      .from('tenants')
      .select('slug')
      .eq('id', tenantId)
      .single()
    const oldSlug = current?.slug ?? null
    if (oldSlug !== data.slug) {
      const netlifyError = await syncNetlifyDomainAlias(oldSlug, data.slug)
      if (netlifyError) {
        return { error: netlifyError }
      }
    }
  }

  const { error } = await supabase.from('tenants').update(data).eq('id', tenantId)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/settings')
  return { error: error?.message ?? null }
}

export async function uploadLogo(
  formData: FormData
): Promise<{ url: string | null; error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()

  const file = formData.get('file') as File | null
  if (!file) return { url: null, error: 'No file provided.' }

  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
  if (!allowed.includes(file.type)) {
    return { url: null, error: 'Only JPEG, PNG, WebP, and SVG are allowed.' }
  }
  if (file.size > 5 * 1024 * 1024) {
    return { url: null, error: 'File must be under 5MB.' }
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
  const fileName = `${tenantId}/logo-${Date.now()}.${ext}`

  const { error } = await supabase.storage
    .from('tenant-assets')
    .upload(fileName, file, { contentType: file.type, upsert: false })

  if (error) return { url: null, error: error.message }

  const { data: { publicUrl } } = supabase.storage
    .from('tenant-assets')
    .getPublicUrl(fileName)

  return { url: publicUrl, error: null }
}

export async function uploadHeroImage(
  formData: FormData
): Promise<{ url: string | null; error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()

  const file = formData.get('file') as File | null
  if (!file) return { url: null, error: 'No file provided.' }

  const allowed = ['image/jpeg', 'image/png', 'image/webp']
  if (!allowed.includes(file.type)) {
    return { url: null, error: 'Only JPEG, PNG, and WebP are allowed.' }
  }
  if (file.size > 10 * 1024 * 1024) {
    return { url: null, error: 'File must be under 10MB.' }
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const fileName = `${tenantId}/hero-${Date.now()}.${ext}`

  const { error } = await supabase.storage
    .from('tenant-assets')
    .upload(fileName, file, { contentType: file.type, upsert: false })

  if (error) return { url: null, error: error.message }

  const { data: { publicUrl } } = supabase.storage
    .from('tenant-assets')
    .getPublicUrl(fileName)

  return { url: publicUrl, error: null }
}

export async function getTenantBranding(): Promise<{
  brand_name: string | null
  primary_color: string | null
  accent_color: string | null
  name: string | null
  plan: string | null
  slug: string | null
} | null> {
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { data } = await supabase.from('tenants')
    .select('name, plan, slug, brand_name, primary_color, accent_color')
    .eq('id', tenantId).single()
  return data ?? null
}

// ── Custom Domain ──────────────────────────────────────────────────────────────

const DOMAIN_REGEX = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i

async function syncNetlifyCustomDomain(domain: string): Promise<string | null> {
  const token = process.env.NETLIFY_AUTH_TOKEN
  const siteId = process.env.NETLIFY_SITE_ID
  if (!token || !siteId) {
    console.error('[syncNetlifyCustomDomain] Missing NETLIFY_AUTH_TOKEN or NETLIFY_SITE_ID')
    return 'Could not register domain in hosting: missing credentials'
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }

  const getRes = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}`, {
    headers, cache: 'no-store',
  })
  if (!getRes.ok) return `Netlify error ${getRes.status} while reading site`

  const site = await getRes.json().catch(() => null)
  const current = site?.domain_aliases
  if (!Array.isArray(current)) return 'Could not register domain in hosting: Netlify returned no alias list'

  if (!current.includes(domain)) {
    const patchRes = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ domain_aliases: [...current, domain] }),
    })
    if (!patchRes.ok) return `Netlify error ${patchRes.status} while adding domain alias`
  }

  return null
}

async function removeNetlifyCustomDomain(domain: string): Promise<void> {
  const token = process.env.NETLIFY_AUTH_TOKEN
  const siteId = process.env.NETLIFY_SITE_ID
  if (!token || !siteId) return

  try {
    const getRes = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!getRes.ok) return
    const site = await getRes.json().catch(() => null)
    const aliases = site?.domain_aliases
    if (!Array.isArray(aliases)) return // never write back a list we couldn't read
    const updated = aliases.filter((a: string) => a !== domain)
    await fetch(`https://api.netlify.com/api/v1/sites/${siteId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain_aliases: updated }),
    })
  } catch {
    // Best-effort — do not throw, the primary error is already being surfaced
  }
}

export async function saveCustomDomain(
  data: { domain: string | null }
): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await getTenantId()

  if (data.domain !== null) {
    const [flagEnabled, { data: tenant }] = await Promise.all([
      isFeatureEnabled(tenantId, 'custom_domains'),
      supabase.from('tenants').select('plan, complimentary_access, trial_started_at').eq('id', tenantId).single(),
    ])
    const effectivePlan = getEffectivePlan(tenant)
    const allowed = flagEnabled && isPlanAtLeast(effectivePlan, CUSTOM_DOMAIN_MIN_PLAN)
    if (!allowed) {
      return { error: 'Custom domains require a Pro plan or higher. Contact support to upgrade.' }
    }
  }

  if (!data.domain) {
    const { error } = await supabase
      .from('tenants')
      .update({ custom_domain: null })
      .eq('id', tenantId)
    if (!error) revalidatePath('/dashboard/settings/domain')
    return { error: error?.message ?? null }
  }

  const domain = data.domain.trim().toLowerCase()

  if (domain.includes('epuredrive.com')) {
    return { error: 'Cannot use epuredrive.com as a custom domain.' }
  }

  if (!DOMAIN_REGEX.test(domain)) {
    return { error: 'Invalid domain format. Use something like fleet.yourcompany.com' }
  }

  const netlifyError = await syncNetlifyCustomDomain(domain)
  if (netlifyError) return { error: netlifyError }

  const { error: dbError } = await supabase
    .from('tenants')
    .update({ custom_domain: domain })
    .eq('id', tenantId)

  if (dbError) {
    // Compensating rollback: remove the alias from Netlify
    await removeNetlifyCustomDomain(domain)
    return { error: dbError.message }
  }

  revalidatePath('/dashboard/settings/domain')
  return { error: null }
}

export async function updateRentalFees(data: {
  fuel_charge_per_level: number | null
}): Promise<{ error: string | null }> {
  if (data.fuel_charge_per_level !== null) {
    if (!isFinite(data.fuel_charge_per_level) || data.fuel_charge_per_level < 0) {
      return { error: 'Fuel charge must be a non-negative number.' }
    }
  }
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { error } = await supabase.from('tenants').update(data).eq('id', tenantId)
  revalidatePath('/dashboard/settings/payments')
  return { error: error?.message ?? null }
}

export async function updateRenterProtection(data: {
  require_id_verification: boolean
  deposit_hold_amount: number | null
}): Promise<{ error: string | null }> {
  if (data.deposit_hold_amount !== null) {
    if (!isFinite(data.deposit_hold_amount) || data.deposit_hold_amount < 0 || data.deposit_hold_amount > 10000) {
      return { error: 'Deposit must be between $0 and $10,000.' }
    }
  }
  const supabase = await createClient()
  const tenantId = await getTenantId()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('plan, complimentary_access, trial_started_at')
    .eq('id', tenantId)
    .single()
  const turningOn = data.require_id_verification || (data.deposit_hold_amount ?? 0) > 0
  if (turningOn && !isPlanAtLeast(getEffectivePlan(tenant), 'pro')) {
    return { error: 'ID verification and deposit holds are part of the Pro plan.' }
  }
  const { error } = await supabase
    .from('tenants')
    .update({
      require_id_verification: data.require_id_verification,
      deposit_hold_amount: data.deposit_hold_amount && data.deposit_hold_amount > 0 ? data.deposit_hold_amount : null,
    })
    .eq('id', tenantId)
  revalidatePath('/dashboard/settings/payments')
  return { error: error?.message ?? null }
}

export async function updateBonzah(data: {
  bonzah_enabled: boolean
  bonzah_url: string | null
}): Promise<{ error: string | null }> {
  if (data.bonzah_url !== null && !isBonzahUrl(data.bonzah_url)) {
    return { error: 'The Bonzah link must start with https:// and be on bonzah.com.' }
  }
  const supabase = await createClient()
  const tenantId = await getTenantId()
  if (!bonzahAvailable(tenantId)) {
    return { error: 'Bonzah coverage is not available for this account yet.' }
  }
  const { error } = await supabase
    .from('tenants')
    .update({ bonzah_enabled: data.bonzah_enabled === true, bonzah_url: data.bonzah_url })
    .eq('id', tenantId)
  revalidatePath('/dashboard/settings/payments')
  return { error: error?.message ?? null }
}
