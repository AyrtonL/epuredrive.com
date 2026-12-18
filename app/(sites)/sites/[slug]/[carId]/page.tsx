// app/sites/[slug]/[carId]/page.tsx
import { notFound } from 'next/navigation'
import { getSiteBase } from '@/lib/utils/site-base'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadBookingTaxes } from '@/lib/booking/taxes'
import type { Car, Tenant, PickupLocation, RentalExtra } from '@/lib/supabase/types'
import type { Metadata } from 'next'
import { buildCarMetadata, tenantSiteUrl } from '@/lib/utils/fleet-metadata'
import { getSiteLang } from '@/lib/i18n/site-server'
import { siteDict } from '@/lib/i18n/site'
import { buildBreadcrumbSchema, buildCarProductSchema } from '@/lib/utils/jsonld'
import JsonLd from '@/components/JsonLd'
import CarDetailView from '@/components/sites/CarDetailView'
import { PUBLIC_CAR_COLUMNS } from '@/lib/sites/public-car'
import { carDisplayName } from '@/lib/utils/car-display-name'
import BookingPaidPixel from '@/components/sites/BookingPaidPixel'
import { loadBonzahSettings } from '@/lib/insurance/bonzah'

interface Props {
  params: Promise<{ slug: string; carId: string }>
  searchParams: Promise<{ booked?: string; pickup?: string; return?: string; pickTime?: string; retTime?: string; location?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  // Unknown paths on a tenant host (e.g. /anything) land here. Resolve them to
  // a real 404 in metadata, which runs before the loading.tsx shell streams —
  // otherwise the response is already a 200 by the time the page calls notFound().
  if (!/^\d+$/.test(params.carId)) notFound()

  const supabase = await createClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, brand_name, slug, logo_url, custom_domain')
    .eq('slug', params.slug)
    .single()

  if (!tenant) notFound()

  const { data: car } = await supabase
    .from('cars')
    .select('id, make, model, model_full, description, image_url, gallery')
    .eq('id', Number(params.carId))
    .eq('is_sample', false)
    .eq('hide_from_site', false)
    .eq('tenant_id', (tenant as Tenant).id)
    .single()

  if (!car) notFound()

  return buildCarMetadata(
    car as Pick<Car, 'id' | 'make' | 'model' | 'model_full' | 'description' | 'image_url' | 'gallery'>,
    tenant as Pick<Tenant, 'name' | 'brand_name' | 'slug' | 'logo_url' | 'custom_domain'>
  )
}

export default async function CarDetailPage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  if (!/^\d+$/.test(params.carId)) notFound()
  const supabase = await createClient()
  const base = await getSiteBase(params.slug)
  const lang = await getSiteLang()
  const t = siteDict(lang)

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, brand_name, slug, custom_domain, stripe_account_id, square_merchant_id, payment_processor, whatsapp_phone, pickup_locations, card_surcharge_rate')
    .eq('slug', params.slug)
    .single()

  if (!tenant) notFound()

  const { data: car } = await supabase
    .from('cars')
    .select(PUBLIC_CAR_COLUMNS)
    .eq('id', Number(params.carId))
    .eq('is_sample', false)
    .eq('hide_from_site', false)
    .eq('tenant_id', tenant.id)
    .single()

  if (!car) notFound()

  const pickupLocations = Array.isArray(tenant.pickup_locations)
    ? (tenant.pickup_locations as PickupLocation[])
    : []

  // Fetch active rental extras for this tenant
  const { data: rentalExtras } = await supabase
    .from('rental_extras')
    .select('id, name, description, pricing_type, price')
    .eq('tenant_id', tenant.id)
    .eq('is_active', true)
    .order('sort_order')
    .order('created_at')

  // Taxes the operator charges on bookings, so the price shown matches the charge.
  // tax_settings has no public read policy; read with the server-only admin client.
  const bookingTaxes = await loadBookingTaxes(createAdminClient(), tenant.id).catch(() => [])
  const bonzah = await loadBonzahSettings(supabase, tenant.id)

  // Public row: only PUBLIC_CAR_COLUMNS are present (no VIN/plate/GPS).
  const typedCar = car as unknown as Car
  const displayName = tenant.brand_name || tenant.name
  const tenantUrl = tenantSiteUrl(tenant.slug!, tenant.custom_domain)
  const modelDisplay = typedCar.model_full ?? typedCar.model

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'éPure Drive', url: 'https://epuredrive.com' },
    { name: displayName, url: tenantUrl },
    { name: carDisplayName(typedCar), url: `${tenantUrl}/${typedCar.id}` },
  ])

  const carProductSchema = buildCarProductSchema(
    {
      make: typedCar.make,
      model: typedCar.model,
      modelFull: typedCar.model_full,
      description: typedCar.description,
      imageUrl: typedCar.gallery?.[0] ?? typedCar.image_url,
      dailyRate: typedCar.daily_rate,
      year: typedCar.year,
      url: `${tenantUrl}/${typedCar.id}`,
    },
    { name: displayName, slug: tenant.slug!, url: tenantUrl }
  )

  return (
    <div className="max-w-6xl mx-auto px-6 py-12" data-light-adapt>
      <JsonLd schema={breadcrumbSchema} />
      <JsonLd schema={carProductSchema} />
      {searchParams.booked === 'true' && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm px-5 py-4 rounded-2xl mb-8 flex items-center gap-3">
          <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {t.paymentConfirmedBanner}
        </div>
      )}
      {searchParams.booked === 'true' && (
        <BookingPaidPixel />
      )}
      <a
        href={`${base}/fleet`}
        className="text-white/40 text-sm hover:text-white mb-8 inline-block transition-colors"
      >
        ← {t.backToFleet}
      </a>
      <CarDetailView
        car={car as unknown as Car}
        tenantId={tenant.id}
        slug={tenant.slug!}
        paymentsEnabled={!!tenant.stripe_account_id || !!tenant.square_merchant_id}
        paymentProcessor={tenant.payment_processor ?? 'stripe'}
        cardSurchargeRate={tenant.card_surcharge_rate ?? null}
        whatsappPhone={tenant.whatsapp_phone ?? null}
        pickupLocations={pickupLocations}
        rentalExtras={(rentalExtras as RentalExtra[]) ?? []}
        bookingTaxes={bookingTaxes}
        bonzahEnabled={bonzah.enabled}
      />
    </div>
  )
}
