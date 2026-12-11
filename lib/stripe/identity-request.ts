import type { SupabaseClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email/resend'
import { identityVerificationRequestEmail, type TenantBrand } from '@/lib/email/templates/rentals'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { identityLink, newIdentityToken } from './renter-protection'
import { emailLang } from '@/lib/email/lang'

const BRAND_COLUMNS =
  'name, brand_name, logo_url, owner_email, owner_phone, company_phone, whatsapp_phone, company_address'

/**
 * Gives the reservation a verification link (reusing its token if it has one),
 * marks it pending and emails the renter. Pass the admin client from webhooks
 * and the tenant's own client from the dashboard (RLS scopes it).
 */
export async function requestIdentityVerification(
  supabase: SupabaseClient,
  tenantId: string,
  reservationId: string,
): Promise<{ error: string | null; link?: string }> {
  const { data: reservation } = await supabase
    .from('reservations')
    .select('id, car_id, customer_name, customer_email, pickup_date, identity_token, identity_status, lang')
    .eq('id', reservationId)
    .eq('tenant_id', tenantId)
    .single()

  if (!reservation) return { error: 'Booking not found' }
  if (reservation.identity_status === 'verified') return { error: 'This renter is already verified' }

  const token = reservation.identity_token || newIdentityToken()
  const { error: updateError } = await supabase
    .from('reservations')
    .update({
      identity_token: token,
      identity_status: reservation.identity_status === 'processing' ? 'processing' : 'pending',
    })
    .eq('id', reservationId)
    .eq('tenant_id', tenantId)
  if (updateError) return { error: updateError.message }

  const link = identityLink(token)
  if (!reservation.customer_email) {
    return { error: 'This booking has no renter email. Copy the link and send it yourself.', link }
  }

  const [{ data: tenant }, { data: car }] = await Promise.all([
    supabase.from('tenants').select(BRAND_COLUMNS).eq('id', tenantId).single(),
    reservation.car_id
      ? supabase.from('cars').select('make, model, model_full').eq('id', reservation.car_id).single()
      : Promise.resolve({ data: null }),
  ])

  const brand: TenantBrand = {
    name: tenant?.brand_name || tenant?.name || 'Your Rental Company',
    logoUrl: tenant?.logo_url ?? null,
    email: tenant?.owner_email ?? null,
    phone: tenant?.company_phone || tenant?.whatsapp_phone || tenant?.owner_phone || null,
    address: tenant?.company_address ?? null,
  }

  const lang = emailLang(reservation.lang)
  let sendError: string | null = null
  try {
    const result = await sendEmail({
      to: reservation.customer_email,
      fromName: brand.name,
      replyTo: brand.email ?? undefined,
      ...identityVerificationRequestEmail({
        customerName: reservation.customer_name || (lang === 'es' ? 'cliente' : 'there'),
        brand,
        carName: car ? carDisplayName(car) || 'Your rental' : 'Your rental',
        pickupDate: reservation.pickup_date || '',
        verifyUrl: link,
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
