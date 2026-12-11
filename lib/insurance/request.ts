// lib/insurance/request.ts — email the renter their insurance link.
import type { SupabaseClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email/resend'
import { insuranceRequestEmail, type TenantBrand } from '@/lib/email/templates/rentals'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { appUrl } from '@/lib/stripe/renter-protection'
import { insuranceLink, insuranceToken } from './renter-insurance'
import { emailLang } from '@/lib/email/lang'

const BRAND_COLUMNS =
  'slug, name, brand_name, logo_url, owner_email, owner_phone, company_phone, whatsapp_phone, company_address'

/** The renter's link for a booking (no email sent). */
export async function getInsuranceLink(
  supabase: SupabaseClient,
  tenantId: string,
  reservationId: string,
): Promise<{ error: string | null; link?: string }> {
  const { data: tenant } = await supabase.from('tenants').select('slug').eq('id', tenantId).single()
  if (!tenant?.slug) return { error: "Your booking site isn't set up yet." }
  return { error: null, link: insuranceLink(appUrl(), tenant.slug, insuranceToken(reservationId)) }
}

/**
 * Emails the renter a link to add their insurance. Pass the tenant's own
 * client from the dashboard (RLS scopes it).
 */
export async function requestRenterInsurance(
  supabase: SupabaseClient,
  tenantId: string,
  reservationId: string,
): Promise<{ error: string | null; link?: string }> {
  const { data: reservation } = await supabase
    .from('reservations')
    .select('id, car_id, customer_name, customer_email, pickup_date, lang')
    .eq('id', reservationId)
    .eq('tenant_id', tenantId)
    .single()
  if (!reservation) return { error: 'Booking not found' }

  const { data: tenant } = await supabase.from('tenants').select(BRAND_COLUMNS).eq('id', tenantId).single()
  if (!tenant?.slug) return { error: "Your booking site isn't set up yet." }

  const link = insuranceLink(appUrl(), tenant.slug, insuranceToken(reservationId))
  if (!reservation.customer_email) {
    return { error: 'This booking has no renter email. Copy the link and send it yourself.', link }
  }

  const { data: car } = reservation.car_id
    ? await supabase.from('cars').select('make, model, model_full').eq('id', reservation.car_id).single()
    : { data: null }

  const brand: TenantBrand = {
    name: tenant.brand_name || tenant.name || 'Your Rental Company',
    logoUrl: tenant.logo_url ?? null,
    email: tenant.owner_email ?? null,
    phone: tenant.company_phone || tenant.whatsapp_phone || tenant.owner_phone || null,
    address: tenant.company_address ?? null,
  }

  const lang = emailLang(reservation.lang)
  let sendError: string | null = null
  try {
    const result = await sendEmail({
      to: reservation.customer_email,
      fromName: brand.name,
      replyTo: brand.email ?? undefined,
      ...insuranceRequestEmail({
        customerName: reservation.customer_name || (lang === 'es' ? 'cliente' : 'there'),
        brand,
        carName: car ? carDisplayName(car) || 'Your rental' : 'Your rental',
        pickupDate: reservation.pickup_date || '',
        insuranceUrl: link,
        lang,
      }),
    })
    sendError = result.error
  } catch (err: unknown) {
    sendError = err instanceof Error ? err.message : 'Email failed'
  }
  if (sendError) return { error: `The email could not be sent (${sendError}). Copy the link and send it yourself.`, link }
  return { error: null, link }
}
