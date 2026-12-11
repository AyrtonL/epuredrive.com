// lib/netlify/domain-aliases.ts
//
// Every company's booking site lives at {slug}.epuredrive.com, which only
// answers once that host is a domain alias of this Netlify site. Tenant
// creation and slug changes register the alias with a read-then-write of the
// whole alias list, so two sign-ups close together can drop one another's
// alias, and the company's site then shows Netlify's "Site not found".
// ensureTenantSubdomain registers one company and checks it stuck; the hourly
// /api/cron/domain-aliases job adds back any that are still missing.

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

export interface EnsureOptions {
  /** Tries before giving up (each one re-reads the list). Default 3. */
  attempts?: number
  /** Wait before a retry, multiplied by the try number. Default 400 ms. */
  retryDelayMs?: number
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Adds any of `wanted` that the Netlify site lacks, then reads the list back
 * to confirm they stuck. Only ever adds: aliases removed on purpose (an old
 * slug, a dropped custom domain) are not in `wanted`, and nothing already
 * registered is taken away.
 *
 * Netlify only takes the whole alias list, so a sign-up running at the same
 * moment can overwrite ours. Reading it back and retrying covers that. A read
 * that doesn't return a real list stops the write, since writing back a list
 * we never read would drop every other company's address.
 */
export async function ensureDomainAliases(wanted: string[], opts: EnsureOptions = {}): Promise<AliasSyncResult> {
  const token = process.env.NETLIFY_AUTH_TOKEN
  const siteId = process.env.NETLIFY_SITE_ID
  if (!token || !siteId) return { added: [], error: 'Missing NETLIFY_AUTH_TOKEN or NETLIFY_SITE_ID' }
  if (wanted.length === 0) return { added: [], error: null }

  const attempts = Math.max(1, opts.attempts ?? 3)
  const retryDelayMs = opts.retryDelayMs ?? 400
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const siteUrl = `https://api.netlify.com/api/v1/sites/${siteId}`

  const readAliases = async (): Promise<string[] | string> => {
    const res = await fetch(siteUrl, { headers, cache: 'no-store' })
    if (!res.ok) return `Netlify error ${res.status} while reading site`
    const site = (await res.json().catch(() => null)) as { domain_aliases?: unknown } | null
    // A real site always has the field (an empty list when there are none).
    const list = site?.domain_aliases
    if (!Array.isArray(list) || list.some((a) => typeof a !== 'string')) {
      return 'Netlify returned no readable alias list'
    }
    return list as string[]
  }

  const added = new Set<string>()
  let lastError: string | null = null

  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (attempt > 1) await sleep(retryDelayMs * (attempt - 1))

    const current = await readAliases()
    if (typeof current === 'string') {
      lastError = current
      continue
    }
    const missing = missingAliases(current, wanted)
    if (missing.length === 0) return { added: Array.from(added), error: null }

    const patchRes = await fetch(siteUrl, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ domain_aliases: [...current, ...missing] }),
    })
    if (!patchRes.ok) {
      lastError = `Netlify error ${patchRes.status} while adding domain aliases`
      continue
    }
    missing.forEach((h) => added.add(h))
    lastError = null
  }

  // Confirm the last write stuck.
  const final = await readAliases()
  if (typeof final === 'string') return { added: Array.from(added), error: lastError ?? final }
  const stillMissing = missingAliases(final, wanted)
  if (stillMissing.length === 0) return { added: Array.from(added), error: null }
  return {
    added: Array.from(added).filter((h) => !stillMissing.includes(h)),
    error: lastError ?? `Still not registered after ${attempts} tries: ${stillMissing.join(', ')}`,
  }
}

/**
 * Registers a new company's {slug}.epuredrive.com. Call it whenever a tenant
 * is created; it never throws, so a Netlify hiccup can't fail the sign-up
 * (the hourly /api/cron/domain-aliases job picks up anything left over).
 */
export async function ensureTenantSubdomain(slug: string, opts?: EnsureOptions): Promise<AliasSyncResult> {
  const wanted = tenantSubdomains([slug])
  if (wanted.length === 0) return { added: [], error: `Slug "${slug}" can't be used as a subdomain` }
  try {
    const result = await ensureDomainAliases(wanted, opts)
    if (result.error) console.error('[ensureTenantSubdomain]', slug, result.error)
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[ensureTenantSubdomain]', slug, message)
    return { added: [], error: message }
  }
}
