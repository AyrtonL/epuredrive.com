import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Tenant, Car } from '@/lib/supabase/types'
import type { Metadata } from 'next'
import { buildFleetMetadata, tenantSiteUrl } from '@/lib/utils/fleet-metadata'
import { buildBreadcrumbSchema, buildAutoRentalSchema } from '@/lib/utils/jsonld'
import JsonLd from '@/components/JsonLd'
import HeroSection from '@/components/sites/HeroSection'
import FleetPreview from '@/components/sites/FleetPreview'
import ExperienceSection from '@/components/sites/ExperienceSection'
import HowItWorksSection from '@/components/sites/HowItWorksSection'
import ConciergeSection from '@/components/sites/ConciergeSection'
import { getSiteBase } from '@/lib/utils/site-base'
import { PUBLIC_CAR_COLUMNS, PUBLIC_TENANT_COLUMNS } from '@/lib/sites/public-car'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const supabase = await createClient()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('name, brand_name, slug, logo_url, custom_domain')
    .eq('slug', params.slug)
    .single()

  if (!tenant) return { title: 'Fleet' }
  const meta = buildFleetMetadata(tenant as Pick<Tenant, 'name' | 'brand_name' | 'slug' | 'logo_url' | 'custom_domain'>, params.slug)
  // The [slug] layout's title template doesn't reach a page in its own
  // segment, so opt out of the root "| éPure Drive" suffix explicitly.
  return { ...meta, title: { absolute: meta.title as string } }
}

export default async function TenantLandingPage(props: Props) {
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

  const { data: cars } = await supabase
    .from('cars')
    .select(PUBLIC_CAR_COLUMNS)
    .eq('tenant_id', typedTenant.id)
    .in('status', ['available', 'active'])
    .eq('is_sample', false)
    .eq('hide_from_site', false)
    .order('daily_rate', { ascending: true })

  const fleet = (cars ?? []) as unknown as Car[] // PUBLIC_CAR_COLUMNS only

  const displayName = typedTenant.brand_name ?? typedTenant.name
  const tenantUrl = tenantSiteUrl(typedTenant.slug!, typedTenant.custom_domain)

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'éPure Drive', url: 'https://epuredrive.com' },
    { name: displayName, url: tenantUrl },
  ])

  const rates = fleet.map((c) => Number(c.daily_rate)).filter((r) => r > 0)
  const autoRentalSchema = buildAutoRentalSchema({
    name: displayName,
    slug: typedTenant.slug!,
    url: tenantUrl,
    logoUrl: typedTenant.logo_url,
    description: typedTenant.tagline,
    telephone: typedTenant.company_phone || typedTenant.whatsapp_phone,
    address: typedTenant.company_address,
    areaServed: typedTenant.pickup_locations.filter((l) => !l.delivery_to_customer).map((l) => l.label).filter(Boolean),
    dailyRateRange: rates.length > 0 ? { min: Math.min(...rates), max: Math.max(...rates) } : null,
  })

  return (
    <main>
      <JsonLd schema={breadcrumbSchema} />
      <JsonLd schema={autoRentalSchema} />
      <HeroSection
        tenant={typedTenant}
        carCount={fleet.length}
        slug={params.slug}
        locations={typedTenant.pickup_locations}
      />

      <FleetPreview cars={fleet} base={await getSiteBase(params.slug)} theme={typedTenant.site_theme || 'dark'} />

      <HowItWorksSection tenant={typedTenant} />

      <ExperienceSection cars={fleet} tenant={typedTenant} />

      <ConciergeSection tenant={typedTenant} cars={fleet} />
    </main>
  )
}
