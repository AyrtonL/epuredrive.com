// lib/i18n/dashboard-server.ts
import { cookies, headers } from 'next/headers'
import { DASH_LANG_COOKIE, pickDashLang, type DashLang } from './dashboard'

/** The dashboard language for this request (server components only). */
export async function getDashLang(): Promise<DashLang> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()])
  return pickDashLang(cookieStore.get(DASH_LANG_COOKIE)?.value, headerList.get('accept-language'))
}
