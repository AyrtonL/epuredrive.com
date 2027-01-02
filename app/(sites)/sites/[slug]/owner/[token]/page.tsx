import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSiteLang } from '@/lib/i18n/site-server'
import { longSiteDate, siteLocale, type SiteLang } from '@/lib/i18n/site'
import { todayISO } from '@/lib/finance/revenue'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { formatMoney } from '@/lib/utils/format'
import { loadOwnerPortal } from '@/lib/consignments/owner-portal-load'
import {
  isMonth,
  ownerExpenseLines,
  ownerMonthStatement,
  recentMonths,
} from '@/lib/consignments/owner-portal'
import { computeCarPayout } from '@/lib/consignments/payouts'
import { formatPeriodMonth, ownerBalance, paidByOwner } from '@/lib/consignments/owner-payouts'
import { ownerPortalLang } from '@/lib/consignments/owner-portal'
import OwnerPortalView from './OwnerPortalView'

export const dynamic = 'force-dynamic'

// A personal link: keep it out of search engines and out of shared caches.
export const metadata: Metadata = { robots: { index: false, follow: false } }

interface Props {
  params: Promise<{ slug: string; token: string }>
  searchParams: Promise<{ m?: string }>
}

const HISTORY_MONTHS = 12

export default async function OwnerPortalPage(props: Props) {
  // ?m= picks the month, ?lang= the language the owner chose on the page.
  const searchParams = (await props.searchParams) as { m?: string; lang?: string }
  const params = await props.params
  const data = await loadOwnerPortal(createAdminClient(), params.token, params.slug)
  const langParam = searchParams.lang === 'en' || searchParams.lang === 'es' ? searchParams.lang : null
  const lang: SiteLang = ownerPortalLang(langParam, data.ok ? data.owner.portal_lang : null, await getSiteLang())
  return <OwnerPortalView data={data} lang={lang} monthParam={searchParams.m} langParam={langParam} />
}
