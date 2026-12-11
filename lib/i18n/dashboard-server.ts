// lib/i18n/dashboard-server.ts
import { cookies, headers } from 'next/headers'
import { DASH_LANG_COOKIE, pickDashLang, type DashLang } from './dashboard'

/** The dashboard language for this request (server components only). */
export function getDashLang(): DashLang {
  return pickDashLang(cookies().get(DASH_LANG_COOKIE)?.value, headers().get('accept-language'))
}
