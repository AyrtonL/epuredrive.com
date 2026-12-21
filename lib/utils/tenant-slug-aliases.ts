/**
 * Old tenant subdomains that Google or shared links still point to, mapped to
 * the slug that replaced them. The middleware answers them with a permanent
 * redirect, and the hourly domain-aliases cron keeps each old host registered
 * on Netlify, since a host Netlify doesn't know never reaches the middleware.
 */
export const TENANT_SLUG_ALIASES: Record<string, string> = {
  // éPure's booking site moved to epurerental; the old address is still in
  // social posts and was crawled by Google (Search Console 404, Dec 2026).
  epurecarent: 'epurerental',
}
