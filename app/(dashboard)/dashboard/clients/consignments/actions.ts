'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { PLAN_ACCESS_COLUMNS } from '@/lib/plan/effective-plan'
import { ownerPortalAllowed, ownerPortalLink, ownerPortalToken } from '@/lib/consignments/owner-portal'
import { appUrl } from '@/lib/stripe/renter-protection'
import { sendEmail } from '@/lib/email/resend'
import { ownerPortalEmail, type TenantBrand } from '@/lib/email/templates/rentals'
import { emailLang } from '@/lib/email/lang'
import { validateOwnerPayout, type OwnerPayoutInput } from '@/lib/consignments/owner-payouts'

const PATH = '/dashboard/clients/consignments'

export interface OwnerInput {
  name: string
  email: string | null
  phone: string | null
  default_percentage: number | null
  /** Owner's default share of expenses (%). NULL = same as default_percentage. */
  default_expense_percentage: number | null
  notes: string | null
}

export interface ConsignmentInput {
  owner_id: string
  car_id: number
  owner_percentage: number
  /** Owner's share of this car's expenses (%). NULL = same as owner_percentage. */
  owner_expense_percentage: number | null
  contract_start: string | null
  contract_end: string | null
  notes: string | null
}

async function tenant(): Promise<string> {
  const { tenantId } = await requireTenantId()
  return tenantId
}

export async function createOwner(data: OwnerInput): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await tenant()
  const { error } = await supabase.from('consignment_owners').insert({ ...data, tenant_id: tenantId })
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}

export async function updateOwner(id: string, data: Partial<OwnerInput>): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await tenant()
  const { error } = await supabase.from('consignment_owners').update(data).eq('id', id).eq('tenant_id', tenantId)
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}

export async function deleteOwner(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await tenant()
  const { count, error: countError } = await supabase
    .from('consignments')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', id)
    .eq('tenant_id', tenantId)
  // Fail closed: if we cannot verify the car count, do not risk deleting.
  if (countError) {
    return { error: 'Could not verify this owner has no cars. Please try again.' }
  }
  if ((count ?? 0) > 0) {
    return { error: "Remove or reassign this owner's cars first." }
  }
  const { error } = await supabase.from('consignment_owners').delete().eq('id', id).eq('tenant_id', tenantId)
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}

export async function createConsignment(data: ConsignmentInput): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await tenant()
  const { error } = await supabase.from('consignments').insert({ ...data, tenant_id: tenantId })
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}

export async function updateConsignment(id: string, data: Partial<ConsignmentInput>): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await tenant()
  const { error } = await supabase.from('consignments').update(data).eq('id', id).eq('tenant_id', tenantId)
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}

export async function deleteConsignment(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await tenant()
  const { error } = await supabase.from('consignments').delete().eq('id', id).eq('tenant_id', tenantId)
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}

// ── Owner portal ─────────────────────────────────────────────────────────────

const PORTAL_TENANT_COLUMNS = `slug, name, brand_name, logo_url, owner_email, owner_phone, company_phone, whatsapp_phone, company_address, ${PLAN_ACCESS_COLUMNS}`

type PortalResult = { error: string | null; link?: string | null }

/** The signed-in tenant and one of its owners, when the plan includes the portal. */
async function portalContext(ownerId: string) {
  const supabase = await createClient()
  const tenantId = await tenant()
  const [{ data: t }, { data: owner }] = await Promise.all([
    supabase.from('tenants').select(PORTAL_TENANT_COLUMNS).eq('id', tenantId).single(),
    supabase
      .from('consignment_owners')
      .select('id, name, email, portal_enabled, portal_version, portal_lang')
      .eq('id', ownerId)
      .eq('tenant_id', tenantId)
      .single(),
  ])
  if (!t || !owner) return { ok: false as const, error: 'Owner not found' }
  if (!ownerPortalAllowed(t)) return { ok: false as const, error: 'The owner portal is part of the Pro plan.' }
  return { ok: true as const, supabase, tenantId, tenant: t, owner }
}

function linkFor(slug: string | null | undefined, ownerId: string, version: number | null | undefined): string | null {
  if (!slug) return null
  return ownerPortalLink(appUrl(), slug, ownerPortalToken(ownerId, Number(version ?? 1)))
}

/** Turn an owner's portal on or off, and choose whether it lists expense lines. */
export async function setOwnerPortal(
  ownerId: string,
  settings: { enabled: boolean; showExpenses: boolean },
): Promise<PortalResult> {
  const ctx = await portalContext(ownerId)
  if (!ctx.ok) return { error: ctx.error }
  const { error } = await ctx.supabase
    .from('consignment_owners')
    .update({ portal_enabled: settings.enabled, portal_show_expenses: settings.showExpenses })
    .eq('id', ownerId)
    .eq('tenant_id', ctx.tenantId)
  revalidatePath(PATH)
  if (error) return { error: error.message }
  return { error: null, link: settings.enabled ? linkFor(ctx.tenant.slug, ownerId, ctx.owner.portal_version) : null }
}

/** The language of an owner's portal and link email. null = the owner's browser language. */
export async function setOwnerPortalLang(ownerId: string, langValue: string | null): Promise<PortalResult> {
  const ctx = await portalContext(ownerId)
  if (!ctx.ok) return { error: ctx.error }
  const portalLang = langValue === 'en' || langValue === 'es' ? langValue : null
  const { error } = await ctx.supabase
    .from('consignment_owners')
    .update({ portal_lang: portalLang })
    .eq('id', ownerId)
    .eq('tenant_id', ctx.tenantId)
  revalidatePath(PATH)
  if (error) return { error: error.message }
  return { error: null }
}

/** Make a new link. Every older link for this owner stops working. */
export async function newOwnerPortalLink(ownerId: string): Promise<PortalResult> {
  const ctx = await portalContext(ownerId)
  if (!ctx.ok) return { error: ctx.error }
  const version = Number(ctx.owner.portal_version ?? 1) + 1
  const { error } = await ctx.supabase
    .from('consignment_owners')
    .update({ portal_version: version })
    .eq('id', ownerId)
    .eq('tenant_id', ctx.tenantId)
  revalidatePath(PATH)
  if (error) return { error: error.message }
  return { error: null, link: ctx.owner.portal_enabled ? linkFor(ctx.tenant.slug, ownerId, version) : null }
}

/** Email the owner their portal link, in English or Spanish (their portal language when set). */
export async function emailOwnerPortalLink(ownerId: string, langValue: string): Promise<PortalResult> {
  const ctx = await portalContext(ownerId)
  if (!ctx.ok) return { error: ctx.error }
  const { tenant: t, owner } = ctx
  if (!owner.portal_enabled) return { error: 'Turn the portal on first.' }
  const link = linkFor(t.slug, ownerId, owner.portal_version)
  if (!link) return { error: "Your booking site isn't set up yet." }
  if (!owner.email) return { error: 'This owner has no email. Copy the link and send it yourself.', link }

  const brand: TenantBrand = {
    name: t.brand_name || t.name || 'Your Rental Company',
    logoUrl: t.logo_url ?? null,
    email: t.owner_email ?? null,
    phone: t.company_phone || t.whatsapp_phone || t.owner_phone || null,
    address: t.company_address ?? null,
  }
  const lang = emailLang(langValue)
  let sendError: string | null = null
  try {
    const result = await sendEmail({
      to: owner.email,
      fromName: brand.name,
      replyTo: brand.email ?? undefined,
      ...ownerPortalEmail({ ownerName: owner.name, brand, portalUrl: link, lang }),
    })
    sendError = result.error
  } catch (err: unknown) {
    sendError = err instanceof Error ? err.message : 'Email failed'
  }
  if (sendError) return { error: `The email could not be sent (${sendError}). Copy the link and send it yourself.`, link }
  return { error: null, link }
}

// ── Owner payouts ────────────────────────────────────────────────────────────
// A record of money paid to an owner outside the app. Nothing is charged or sent.

/** Record a payment made to an owner. */
export async function recordOwnerPayout(
  raw: Partial<Record<keyof OwnerPayoutInput, unknown>>,
): Promise<{ error: string | null }> {
  const checked = validateOwnerPayout(raw)
  if (!checked.ok) return { error: checked.error }
  const supabase = await createClient()
  const tenantId = await tenant()
  // The owner must belong to this tenant.
  const { data: owner } = await supabase
    .from('consignment_owners')
    .select('id')
    .eq('id', checked.value.owner_id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!owner) return { error: 'Owner not found' }
  const { error } = await supabase.from('owner_payouts').insert({ ...checked.value, tenant_id: tenantId })
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}

/** Remove a payout recorded by mistake. */
export async function deleteOwnerPayout(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const tenantId = await tenant()
  const { error } = await supabase.from('owner_payouts').delete().eq('id', id).eq('tenant_id', tenantId)
  revalidatePath(PATH)
  return { error: error?.message ?? null }
}
