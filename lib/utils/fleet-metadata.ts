import type { Metadata } from 'next'
import { carDisplayName } from '@/lib/utils/car-display-name'

interface TenantMeta {
  name: string
  brand_name: string | null
  slug: string
  logo_url: string | null
  custom_domain?: string | null
}

interface CarMeta {
  id: number
  make: string
  model: string
  model_full: string | null
  description: string | null
  image_url: string | null
  gallery: string[] | null
}

function resolveImageUrl(url: string | null): string | null {
  if (!url) return null
  if (url.startsWith('http')) return url
  return `/${url}`
}

/** Meta descriptions longer than this get cut off in search results. */
const MAX_DESCRIPTION = 155

function clampDescription(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= MAX_DESCRIPTION) return clean
  const cut = clean.slice(0, MAX_DESCRIPTION - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${cut.slice(0, lastSpace > 80 ? lastSpace : cut.length)}…`
}

/** The company's public site: its own domain when it has one, else its subdomain. */
export function tenantSiteUrl(slug: string, customDomain?: string | null): string {
  const domain = customDomain?.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  return domain ? `https://${domain}` : `https://${slug}.epuredrive.com`
}

/**
 * Tenant pages must carry their own Open Graph and Twitter tags. Without them
 * the root layout's tags (the éPure Drive SaaS pitch) leak into every share
 * preview of a tenant's fleet or car on WhatsApp, Instagram and Facebook.
 */
export function socialTags(opts: {
  title: string
  description: string
  /** Leave out for pages whose own address shouldn't be the canonical share URL. */
  url?: string
  siteName: string
  imageUrl: string | null
}): Pick<Metadata, 'openGraph' | 'twitter'> {
  const images = opts.imageUrl ? [{ url: opts.imageUrl }] : undefined
  return {
    openGraph: {
      title: opts.title,
      description: opts.description,
      ...(opts.url ? { url: opts.url } : {}),
      siteName: opts.siteName,
      type: 'website',
      ...(images ? { images } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: opts.title,
      description: opts.description,
      ...(opts.imageUrl ? { images: [opts.imageUrl] } : {}),
    },
  }
}

export function buildFleetMetadata(tenant: TenantMeta, _slug: string): Metadata {
  const displayName = tenant.brand_name ?? tenant.name
  const canonicalUrl = tenantSiteUrl(tenant.slug, tenant.custom_domain)
  const title = `${displayName} — Fleet`
  const description = `Browse available vehicles from ${displayName}.`

  return {
    title,
    description,
    // No explicit image: the PNG from [slug]/opengraph-image.tsx is used.
    // Tenant logos are often SVG, which Facebook/WhatsApp previews can't show.
    ...socialTags({ title, description, url: canonicalUrl, siteName: displayName, imageUrl: null }),
    alternates: {
      canonical: canonicalUrl,
    },
  }
}

export function buildFleetListMetadata(tenant: TenantMeta): Metadata {
  const displayName = tenant.brand_name ?? tenant.name
  const url = `${tenantSiteUrl(tenant.slug, tenant.custom_domain)}/fleet`
  const title = `${displayName} — Full Fleet`
  const description = `Browse all vehicles available from ${displayName}. Check live availability and book online.`

  return {
    title,
    description,
    ...socialTags({ title, description, url, siteName: displayName, imageUrl: null }),
    alternates: { canonical: url },
  }
}

export function buildCarMetadata(car: CarMeta, tenant: TenantMeta): Metadata {
  const displayName = tenant.brand_name ?? tenant.name
  const name = carDisplayName(car)
  const title = `${name} — ${displayName}`
  const description = clampDescription(
    car.description ?? `Rent the ${name} from ${displayName}. Book online today.`
  )
  const url = `${tenantSiteUrl(tenant.slug, tenant.custom_domain)}/${car.id}`

  const ogImageUrl =
    resolveImageUrl(car.gallery?.[0] ?? null) ?? resolveImageUrl(car.image_url)

  return {
    title,
    description,
    ...socialTags({ title, description, url, siteName: displayName, imageUrl: ogImageUrl }),
    alternates: {
      canonical: url,
    },
  }
}

/**
 * Share tags for every page of a tenant site that doesn't set its own (the
 * [slug] layout). Without them, private pages such as the owner portal, the
 * rental agreement or the insurance form inherited the éPure Drive SaaS pitch
 * from the root layout. No og:url: Facebook re-scrapes og:url, which would
 * swap the page for the home page.
 */
export function buildTenantSiteSocialTags(
  displayName: string,
  description: string,
): Pick<Metadata, 'openGraph' | 'twitter'> {
  return socialTags({ title: displayName, description, siteName: displayName, imageUrl: null })
}

/**
 * The owner portal is a personal link (/owner/<token>). Its preview names the
 * company only: nothing about the owner, their cars or amounts, and no token.
 */
export function buildOwnerPortalMetadata(companyName: string | null, lang: 'en' | 'es'): Metadata {
  const company = companyName?.trim() || null
  const label = lang === 'es' ? 'Portal de dueños' : 'Owner portal'
  const title = company ? `${label} — ${company}` : label
  const description = lang === 'es'
    ? `Tu estado de cuenta privado${company ? ` de ${company}` : ''}. Abre el enlace para verlo.`
    : `Your private owner statement${company ? ` from ${company}` : ''}. Open the link to view it.`
  return {
    title: { absolute: title },
    description,
    ...socialTags({ title, description, siteName: company ?? label, imageUrl: null }),
    // A personal link: keep it out of search engines.
    robots: { index: false, follow: false },
  }
}
