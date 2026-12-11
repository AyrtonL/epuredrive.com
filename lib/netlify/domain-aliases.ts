// lib/netlify/domain-aliases.ts
//
// Every company's booking site lives at {slug}.epuredrive.com, which only
// answers once that host is a domain alias of this Netlify site. Tenant
// creation and slug changes register the alias with a read-then-write of the
// whole alias list, so two sign-ups close together can drop one another's
// alias, and the company's site then shows Netlify's "Site not found".
// This finds the companies whose subdomain is missing and adds them back.

const ROOT = 'epuredrive.com'
// Same rule as getTenantSlug (lib/utils/routing.ts): what the middleware can route.
const ROUTABLE_SLUG = /^[a-z0-9][a-z0-9-]*[a-z0-9]$/
const RESERVED = new Set(['www', 'admin', 'app', 'api'])

/** The {slug}.epuredrive.com hosts the given slugs need, skipping ones the middleware can't route. */
export function tenantSubdomains(slugs: Array<string | null | undefined>): string[] {
  const hosts = new Set<string>()
  for (const slug of slugs) {
    if (!slug || !ROUTABLE_SLUG.test(slug) || RESERVED.has(slug)) continue
    hosts.add(`${slug}.${ROOT}`)
  }
  return Array.from(hosts).sort()
}

/** Hosts in `wanted` that the current alias list lacks (case-insensitive). */
export function missingAliases(current: string[], wanted: string[]): string[] {
  const have = new Set(current.map((a) => a.toLowerCase()))
  return wanted.filter((h) => !have.has(h.toLowerCase()))
}

export interface AliasSyncResult {
  added: string[]
  error: string | null
}

/**
 * Adds any of `wanted` that the Netlify site lacks. Only ever adds: aliases
 * removed on purpose (an old slug, a dropped custom domain) are not in
 * `wanted`, and nothing already registered is taken away.
 */
export async function ensureDomainAliases(wanted: string[]): Promise<AliasSyncResult> {
  const token = process.env.NETLIFY_AUTH_TOKEN
  const siteId = process.env.NETLIFY_SITE_ID
  if (!token || !siteId) return { added: [], error: 'Missing NETLIFY_AUTH_TOKEN or NETLIFY_SITE_ID' }

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const siteUrl = `https://api.netlify.com/api/v1/sites/${siteId}`

  const getRes = await fetch(siteUrl, { headers, cache: 'no-store' })
  if (!getRes.ok) return { added: [], error: `Netlify error ${getRes.status} while reading site` }
  const site = (await getRes.json()) as { domain_aliases?: string[] | null }
  const current = site.domain_aliases ?? []

  const missing = missingAliases(current, wanted)
  if (missing.length === 0) return { added: [], error: null }

  const patchRes = await fetch(siteUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ domain_aliases: [...current, ...missing] }),
  })
  if (!patchRes.ok) return { added: [], error: `Netlify error ${patchRes.status} while adding domain aliases` }
  return { added: missing, error: null }
}
