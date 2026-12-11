// lib/utils/dns-record.ts
//
// The DNS record a tenant adds at their domain provider so their own domain
// opens their booking site (served by this Netlify site).

const NETLIFY_TARGET = 'epuredrivecom.netlify.app'
const NETLIFY_APEX_IP = '75.2.60.5'

/** DNS record a tenant must add for `domain`: CNAME for a subdomain, A for a root domain. */
export function dnsRecordFor(domain: string): { type: 'CNAME' | 'A'; host: string; value: string; isRoot: boolean } {
  const clean = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  const parts = clean.split('.').filter(Boolean)
  // Treat two-part names (brand.com) and common two-level endings (brand.co.uk) as root domains.
  const twoLevel = parts.length >= 3 && ['co', 'com', 'net', 'org'].includes(parts[parts.length - 2]) && parts[parts.length - 1].length === 2
  const rootLen = twoLevel ? 3 : 2
  if (parts.length <= rootLen) return { type: 'A', host: '@', value: NETLIFY_APEX_IP, isRoot: true }
  return { type: 'CNAME', host: parts.slice(0, parts.length - rootLen).join('.'), value: NETLIFY_TARGET, isRoot: false }
}
