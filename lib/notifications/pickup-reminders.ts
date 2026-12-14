import type { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail } from '@/lib/email/resend'
import { pickupReminderCustomerEmail, type TenantBrand } from '@/lib/email/templates/rentals'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { emailLang } from '@/lib/email/lang'

/**
 * Customer-facing D-1 pickup reminder ("your rental starts tomorrow") for
 * confirmed bookings whose pickup_date == tomorrow. Turo trips are skipped
 * because Turo messages its own guests. pickup_reminder_sent_at keeps a
 * re-run of the same day from sending twice.
 */
export async function sendPickupReminders(
  supabase: ReturnType<typeof createAdminClient>,
  tomorrowStr: string,
): Promise<number> {
  const { data, error } = await supabase
    .from('reservations')
    .select('id, car_id, tenant_id, customer_name, customer_email, pickup_date, pickup_time, pickup_location, booking_code, lang, source')
    .eq('status', 'confirmed')
    .eq('pickup_date', tomorrowStr)
    .is('pickup_reminder_sent_at', null)
    .not('customer_email', 'is', null)
    .neq('source', 'turo')

  if (error) {
    console.error('[cron/pickup-reminders] query failed', error.message)
    return 0
  }

  type Row = {
    id: number; car_id: number | null; tenant_id: string | null; customer_name: string | null
    customer_email: string | null; pickup_date: string | null; pickup_time: string | null
    pickup_location: string | null; booking_code: string | null; lang: string | null
  }
  const rows = ((data ?? []) as Row[]).filter((r) => r.tenant_id && r.customer_email && r.pickup_date)
  if (!rows.length) return 0

  const carIds = Array.from(new Set(rows.map((r) => r.car_id).filter((id): id is number => id != null)))
  const tenantIds = Array.from(new Set(rows.map((r) => r.tenant_id as string)))
  const [{ data: cars }, { data: tenants }] = await Promise.all([
    carIds.length
      ? supabase.from('cars').select('id, make, model, model_full').in('id', carIds)
      : Promise.resolve({ data: [] as Array<{ id: number; make: string | null; model: string | null; model_full: string | null }> }),
    supabase
      .from('tenants')
      .select('id, name, brand_name, logo_url, company_address, company_phone, whatsapp_phone, owner_email, owner_phone')
      .in('id', tenantIds),
  ])

  type Tenant = {
    id: string; name: string | null; brand_name: string | null; logo_url: string | null
    company_address: string | null; company_phone: string | null; whatsapp_phone: string | null
    owner_email: string | null; owner_phone: string | null
  }
  const carMap = new Map((cars ?? []).map((c) => [c.id, c]))
  const tenantMap = new Map(((tenants ?? []) as Tenant[]).map((t) => [t.id, t]))

  let sent = 0
  await Promise.allSettled(
    rows.map(async (row) => {
      const tenant = tenantMap.get(row.tenant_id as string)
      if (!tenant) return
      const brand: TenantBrand = {
        name: tenant.brand_name || tenant.name || 'Your Rental',
        logoUrl: tenant.logo_url,
        email: tenant.owner_email,
        phone: tenant.company_phone || tenant.whatsapp_phone || tenant.owner_phone,
        address: tenant.company_address,
      }
      const car = row.car_id != null ? carMap.get(row.car_id) : undefined
      const lang = emailLang(row.lang)
      const result = await sendEmail({
        to: row.customer_email as string,
        fromName: brand.name,
        replyTo: brand.email ?? undefined,
        ...pickupReminderCustomerEmail({
          customerName: row.customer_name || (lang === 'es' ? 'cliente' : 'there'),
          brand,
          carName: (car && carDisplayName(car)) || (lang === 'es' ? 'tu vehículo' : 'your vehicle'),
          pickupDate: row.pickup_date as string,
          pickupTime: row.pickup_time,
          pickupLocation: row.pickup_location,
          bookingCode: row.booking_code,
          lang,
        }),
      })
      if (!result.error) {
        sent += 1
        await supabase
          .from('reservations')
          .update({ pickup_reminder_sent_at: new Date().toISOString() })
          .eq('id', row.id)
      }
    }),
  )
  return sent
}
