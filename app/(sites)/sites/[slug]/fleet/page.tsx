import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Tenant, Car } from '@/lib/supabase/types'
import type { Metadata } from 'next'
import { buildFleetListMetadata } from '@/lib/utils/fleet-metadata'
import FleetGrid from '@/components/sites/FleetGrid'
import BackLink from '@/components/sites/FleetBackLink'
import QuickSearchBar from '@/components/sites/QuickSearchBar'
import { getSiteBase } from '@/lib/utils/site-base'
import { PUBLIC_CAR_COLUMNS, PUBLIC_TENANT_COLUMNS } from '@/lib/sites/public-car'
import { createAdminClient } from '@/lib/supabase/admin'
import { getUnavailableCarIds } from '@/lib/booking/availability'
import { to24h } from '@/lib/booking/dates'
import { getSiteLang } from '@/lib/i18n/site-server'
import { siteDict, shortSiteDate } from '@/lib/i18n/site'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ pickup?: string; return?: string; pickTime?: string; retTime?: string; location?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const supabase = await createClient()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('name, brand_name, slug, logo_url, custom_domain')
    .eq('slug', params.slug)
    .single()

  if (!tenant) notFound()
  return buildFleetListMetadata(tenant as Pick<Tenant, 'name' | 'brand_name' | 'slug' | 'logo_url' | 'custom_domain'>)
}

export default async function FleetSubPage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const supabase = await createClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select(PUBLIC_TENANT_COLUMNS)
    .eq('slug', params.slug)
    .single()

  if (!tenant) notFound()

  const typedTenant = {
    ...tenant,
    pickup_locations: Array.isArray(tenant.pickup_locations) ? tenant.pickup_locations : [],
  } as unknown as Tenant // PUBLIC_TENANT_COLUMNS only (no tokens / private fields)

  const pickupDate = searchParams.pickup
  const returnDate = searchParams.return
  const hasDateSearch = !!(pickupDate && returnDate)

  // Cars already booked/blocked for the requested range. Must use the
  // service-role client: anon has no SELECT on reservations, so the old anon
  // query always returned [] and every car showed as available.
  let unavailableIds = new Set<number>()
  let availabilityFiltered = false
  if (hasDateSearch && ISO_DATE.test(pickupDate!) && ISO_DATE.test(returnDate!)) {
    try {
      unavailableIds = await getUnavailableCarIds(createAdminClient(), typedTenant.id, {
        pickupDate: pickupDate!,
        pickupTime: to24h(searchParams.pickTime),
        returnDate: returnDate!,
        returnTime: to24h(searchParams.retTime),
      })
      availabilityFiltered = true
    } catch (err) {
      // Booking itself is still gated by prepareBooking; show the full fleet.
      console.error('[fleet] availability lookup failed', err)
    }
  }

  const carsQuery = supabase
    .from('cars')
    .select(PUBLIC_CAR_COLUMNS)
    .eq('tenant_id', typedTenant.id)
    .in('status', ['available', 'active'])
    .eq('is_sample', false)
    .eq('hide_from_site', false)
    .order('daily_rate', { ascending: true })

  const { data: cars } = await carsQuery

  const fleet = ((cars ?? []) as unknown as Car[]) // PUBLIC_CAR_COLUMNS only
    .filter((car) => !unavailableIds.has(car.id))
  const displayName = typedTenant.brand_name || typedTenant.name
  const lang = await getSiteLang()
  const t = siteDict(lang)
  const theme = typedTenant.site_theme === 'light' ? 'light' : 'dark'

  const formatDate = (d: string) => shortSiteDate(d, lang)
  const range = hasDateSearch ? `${formatDate(pickupDate!)} – ${formatDate(returnDate!)}` : ''

  return (
    <main>
      {/* Header */}
      <div className="max-w-6xl mx-auto px-6 pt-12 pb-6">
        <div data-light-adapt>
        <BackLink base={await getSiteBase(params.slug)} lang={lang} />

        <div className="text-center mb-8">
          <p className="text-[10px] font-black uppercase tracking-[.4em] text-primary/60 mb-3">{t.completeCollection}</p>
          <h1 className="text-4xl sm:text-5xl font-outfit font-black text-white tracking-tight mb-3">
            {t.fleetTitle}
          </h1>
          <p className="text-white/60 text-sm">
            {availabilityFiltered
              ? fleet.length > 0
                ? t.freeFor(fleet.length, range)
                : t.allBookedFor(range)
              : fleet.length > 0
                ? t.availableFrom(fleet.length, displayName)
                : t.noneFrom(displayName)}
          </p>
        </div>
        </div>

        {/* Quick Search Bar */}
        <div className="mb-6">
          <QuickSearchBar
            base={await getSiteBase(params.slug)}
            locations={typedTenant.pickup_locations}
            inline
            initialPickDate={searchParams.pickup || ''}
            initialRetDate={searchParams.return || ''}
            initialPickTime={searchParams.pickTime || '10:00 AM'}
            initialRetTime={searchParams.retTime || '10:00 AM'}
            initialLocation={searchParams.location || ''}
            collapsible
            theme={theme}
          />
        </div>

      </div>

      <div data-light-adapt>
      <FleetGrid
        cars={fleet}
        base={await getSiteBase(params.slug)}
        tenantId={typedTenant.id}
        pickupLocations={typedTenant.pickup_locations}
        whatsappPhone={typedTenant.whatsapp_phone}
      />
      </div>
    </main>
  )
}
