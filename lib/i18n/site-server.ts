// lib/i18n/site-server.ts
import { cookies, headers } from 'next/headers'
import { SITE_LANG_COOKIE, pickSiteLang, type SiteLang } from './site'

/** The public site's language for this request (server components only). */
export async function getSiteLang(): Promise<SiteLang> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()])
  return pickSiteLang(cookieStore.get(SITE_LANG_COOKIE)?.value, headerList.get('accept-language'))
}
