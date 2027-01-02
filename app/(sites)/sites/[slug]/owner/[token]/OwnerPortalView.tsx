// The owner portal page body: an overview since the start and this year, then
// month by month. Server component; the page loads the data and the language.

import { longSiteDate, siteLocale, type SiteLang } from '@/lib/i18n/site'
import { todayISO } from '@/lib/finance/revenue'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { formatMoney } from '@/lib/utils/format'
import type { OwnerPortalData } from '@/lib/consignments/owner-portal-load'
import {
  ALL_TIME,
  isMonth,
  ownerExpenseLines,
  ownerMonthStatement,
  ownerRangeStatement,
  ownerTripsPart,
  recentMonths,
  type CarMonth,
} from '@/lib/consignments/owner-portal'
import { ownerPortalCopy } from '@/lib/consignments/owner-portal-copy'
import { formatPeriodMonth, ownerBalance, paidByOwner } from '@/lib/consignments/owner-payouts'

const HISTORY_MONTHS = 12

// The portal is not a page of the rental site: hide the site's menu (Fleet,
// Reserve Now...) and its top padding while it is open.
const HIDE_SITE_MENU =
  '[data-site-nav],#scroll-progress{display:none!important}[data-site-main]{padding-top:0!important}'

const money = (n: number) => formatMoney(n, { cents: false })
/** -120 → "-$120" */
const signedMoney = (n: number) => (n < 0 ? `-${money(-n)}` : money(n))
/** 50 → "50", 33.333 → "33.3". */
const fmtPct = (n: number) => String(Math.round(n * 10) / 10)

function monthLabel(month: string, lang: SiteLang, short = false): string {
  return new Date(`${month}-15T12:00:00`).toLocaleDateString(siteLocale(lang), {
    month: short ? 'short' : 'long',
    year: 'numeric',
  })
}

function Message({ text }: { text: string }) {
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
      <style>{HIDE_SITE_MENU}</style>
      <div className="bg-white rounded-2xl shadow-sm p-8 max-w-sm w-full text-center">
        <p className="text-gray-700 font-semibold">{text}</p>
      </div>
    </div>
  )
}

function Stat({
  label,
  value,
  tone = 'text-gray-900',
  big = false,
}: {
  label: string
  value: string
  tone?: string
  big?: boolean
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{label}</div>
      <div className={`mt-1 font-black tracking-tight ${big ? 'text-3xl' : 'text-xl'} ${tone}`}>{value}</div>
    </div>
  )
}

const shareTone = (n: number) => (n < 0 ? 'text-red-600' : 'text-emerald-600')

interface Props {
  data: OwnerPortalData
  lang: SiteLang
  /** ?m= from the URL. */
  monthParam?: string
  /** ?lang= from the URL, kept on the month links once the owner picked one. */
  langParam?: SiteLang | null
}

export default function OwnerPortalView({ data, lang, monthParam, langParam }: Props) {
  const t = ownerPortalCopy(lang)
  if (!data.ok) return <Message text={t.invalid} />

  const { owner, tenant, consignments, cars, reservations, expenses, payouts } = data
  const company = tenant.brand_name || tenant.name || ''
  const today = todayISO()
  const currentMonth = today.slice(0, 7)
  const year = today.slice(0, 4)
  const months = recentMonths(currentMonth, HISTORY_MONTHS)
  const month = isMonth(monthParam) && months.includes(monthParam) ? monthParam : currentMonth

  const carName = new Map(cars.map((c) => [c.id, carDisplayName(c)]))
  const nameOf = (id: number | null) => (id != null ? carName.get(id) ?? '' : '')

  // Overview
  const allTime = ownerRangeStatement(consignments, reservations, expenses, ALL_TIME.from, ALL_TIME.to)
  const thisYear = ownerRangeStatement(consignments, reservations, expenses, `${year}-01-01`, `${year}-12-31`)
  const paidTotal = paidByOwner(payouts).get(owner.id) ?? 0
  const owed = ownerBalance(allTime.ownerShare, paidTotal)

  // Month by month
  const statement = ownerMonthStatement(consignments, reservations, expenses, month)
  const history = months.map((m) => ownerMonthStatement(consignments, reservations, expenses, m))
  const showExpenses = owner.portal_show_expenses !== false
  const lines = showExpenses ? ownerExpenseLines(statement, expenses) : []
  const negative = statement.ownerShare < 0

  const href = (m: string | null, l: SiteLang | null | undefined = langParam) => {
    const q = new URLSearchParams()
    if (m) q.set('m', m)
    if (l) q.set('lang', l)
    const s = q.toString()
    return s ? `?${s}` : '?'
  }

  /** "$1,000 × 50% = $500 − $80 = $420" for one car. */
  const carMath = (c: CarMonth) => {
    const parts = `${money(c.earnedGross)} × ${fmtPct(c.ownerPct)}% = ${money(ownerTripsPart(c))}`
    return c.ownerExpenses > 0
      ? `${parts} − ${money(c.ownerExpenses)} = ${signedMoney(c.ownerShare)}`
      : parts
  }

  return (
    <div className="min-h-screen bg-gray-100 px-4 pb-16 pt-6 text-gray-900" lang={lang}>
      <style>{HIDE_SITE_MENU}</style>
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header: the company and the language, nothing from the rental site */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {tenant.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={tenant.logo_url} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-1" />
            ) : null}
            <div className="min-w-0">
              <div className="truncate font-black tracking-tight">{company}</div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{t.portal}</div>
            </div>
          </div>
          <nav aria-label={t.language} className="flex shrink-0 rounded-full border border-gray-200 bg-white p-1 text-xs font-semibold">
            {(['en', 'es'] as const).map((l) => (
              <a
                key={l}
                href={href(month === currentMonth ? null : month, l)}
                hrefLang={l}
                lang={l}
                aria-current={l === lang ? 'true' : undefined}
                className={`rounded-full px-3 py-1.5 ${l === lang ? 'bg-gray-900 text-white' : 'text-gray-600 hover:text-gray-900'}`}
              >
                {l === 'en' ? 'English' : 'Español'}
              </a>
            ))}
          </nav>
        </header>

        <div>
          <h1 className="text-2xl font-black tracking-tight">{t.hi(owner.name)}</h1>
          <p className="mt-1 text-sm text-gray-600">{t.intro}</p>
        </div>

        {/* ── Overview ─────────────────────────────────────────────── */}
        <section className="space-y-4 rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="text-lg font-black tracking-tight">{t.overview}</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <Stat
              label={owed < 0 ? t.inFavor(company) : t.toBePaid}
              value={money(Math.abs(owed))}
              tone={owed < 0 ? 'text-red-600' : owed > 0 ? 'text-amber-600' : 'text-gray-900'}
              big
            />
            <Stat label={t.paidSoFar} value={money(paidTotal)} big />
          </div>
          <p className="text-xs text-gray-500">{owed < 0 ? t.inFavorNote : t.balanceNote}</p>

          <div className="grid gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2">
            {[
              { title: t.sinceStart, s: allTime },
              { title: t.thisYear(year), s: thisYear },
            ].map(({ title, s }) => (
              <div key={title}>
                <div className="mb-2 text-sm font-bold text-gray-700">{title}</div>
                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-gray-500">{t.carsEarned}</dt>
                    <dd className="font-semibold">{money(s.earnedGross)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-gray-500">{t.tripsPart}</dt>
                    <dd className="font-semibold">{money(ownerTripsPart(s))}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-gray-500">{t.expensesPart}</dt>
                    <dd className="font-semibold">{s.ownerExpenses > 0 ? `-${money(s.ownerExpenses)}` : money(0)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-gray-100 pt-1">
                    <dt className="font-bold">{t.yourShare}</dt>
                    <dd className={`font-black ${shareTone(s.ownerShare)}`}>{signedMoney(s.ownerShare)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-gray-500">{t.trips}</dt>
                    <dd className="font-semibold">{s.trips}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-100 pt-4">
            <div className="mb-2 text-sm font-bold text-gray-700">{t.byCar}</div>
            {allTime.cars.length === 0 ? (
              <p className="text-sm text-gray-500">{t.noCars}</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {allTime.cars.map((c) => (
                  <li key={c.consignment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <div className="font-semibold">{nameOf(c.consignment.car_id)}</div>
                      <div className="text-xs text-gray-500">
                        {t.split}: {fmtPct(c.ownerPct)}% {t.ofTrips}
                        {c.ownerExpensePct !== c.ownerPct ? ` · ${fmtPct(c.ownerExpensePct)}% ${t.ofExpenses}` : ''}
                        {' · '}
                        {c.trips} {t.trips.toLowerCase()}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-black ${shareTone(c.ownerShare)}`}>{signedMoney(c.ownerShare)}</div>
                      <div className="text-xs text-gray-500">
                        {t.earned}: {money(c.earnedGross)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* ── Month by month ───────────────────────────────────────── */}
        <section className="space-y-4 rounded-3xl bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-black tracking-tight">{t.monthByMonth}</h2>
            <p className="text-xs text-gray-500">{t.monthHelp}</p>
          </div>

          <nav className="flex gap-2 overflow-x-auto pb-1" aria-label={t.month}>
            {months.map((m) => (
              <a
                key={m}
                href={href(m)}
                aria-current={m === month ? 'page' : undefined}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  m === month ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-400'
                }`}
              >
                {monthLabel(m, lang, true)}
              </a>
            ))}
          </nav>

          <h3 className="text-sm font-bold capitalize text-gray-700">{monthLabel(month, lang)}</h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label={negative ? t.monthNegative : t.monthShare}
              value={signedMoney(statement.ownerShare)}
              tone={shareTone(statement.ownerShare)}
            />
            <Stat label={t.carsEarned} value={money(statement.earnedGross)} />
            <Stat label={t.expensesPart} value={statement.ownerExpenses > 0 ? `-${money(statement.ownerExpenses)}` : money(0)} />
            <Stat label={t.trips} value={String(statement.trips)} />
          </div>

          {negative && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{t.negativeNote}</p>
          )}

          {statement.cars.length > 0 && (
            <div className="rounded-2xl bg-gray-50 p-4">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">{t.howCalculated}</div>
              <ul className="space-y-1.5 text-sm">
                {statement.cars.map((c) => (
                  <li key={c.consignment.id} className="flex flex-wrap justify-between gap-x-3">
                    <span className="font-semibold">{nameOf(c.consignment.car_id)}</span>
                    <span className="tabular-nums text-gray-700">{carMath(c)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {statement.activeOwnerShare > 0 && (
            <p className="text-xs text-gray-500">
              {t.inProgress}: <span className="font-semibold text-amber-600">{money(statement.activeOwnerShare)}</span>
            </p>
          )}

          {showExpenses && (
            <div className="border-t border-gray-100 pt-4">
              <div className="text-sm font-bold text-gray-700">{t.expenses}</div>
              <p className="mb-2 text-xs text-gray-500">{t.expensesHelp}</p>
              {lines.length === 0 ? (
                <p className="text-sm text-gray-500">{t.noExpenses}</p>
              ) : (
                <ul className="divide-y divide-gray-100 text-sm">
                  {lines.map((l) => (
                    <li key={l.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{l.description || l.category || '—'}</div>
                        <div className="text-xs text-gray-500">
                          {l.date ? longSiteDate(l.date.slice(0, 10), lang) : ''} · {nameOf(l.carId)}
                        </div>
                        {l.customPct && (
                          <div className="mt-1 inline-block rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-700">
                            {t.thisExpense}: {fmtPct(l.ownerPct)}% ({t.usual} {fmtPct(l.usualPct)}%)
                          </div>
                        )}
                        {l.note && <div className="mt-1 whitespace-pre-line text-xs italic text-gray-500">{l.note}</div>}
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-semibold">-{money(l.ownerAmount)}</div>
                        {Math.abs(l.ownerAmount - l.amount) > 0.005 && (
                          <div className={`text-xs ${l.customPct ? 'font-semibold text-amber-700' : 'text-gray-400'}`}>
                            {fmtPct(l.ownerPct)}% {t.of} {money(l.amount)}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="border-t border-gray-100 pt-4">
            <div className="mb-2 text-sm font-bold text-gray-700">{t.history}</div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-gray-500">
                  <th className="pb-2 font-semibold">{t.month}</th>
                  <th className="pb-2 text-right font-semibold">{t.carsEarned}</th>
                  <th className="pb-2 text-right font-semibold">{t.yourShare}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {history.map((h) => (
                  <tr key={h.month} className={h.month === month ? 'bg-gray-50' : undefined}>
                    <td className="py-2 capitalize">
                      <a href={href(h.month)} className="hover:underline">
                        {monthLabel(h.month, lang)}
                      </a>
                    </td>
                    <td className="py-2 text-right text-gray-600">{money(h.earnedGross)}</td>
                    <td className={`py-2 text-right font-semibold ${h.ownerShare < 0 ? 'text-red-600' : ''}`}>
                      {signedMoney(h.ownerShare)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── Payments: shown once the company records one ─────────── */}
        {payouts.length > 0 && (
          <section className="rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-black tracking-tight">{t.payments}</h2>
            <ul className="divide-y divide-gray-100 text-sm">
              {payouts.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="font-medium">{longSiteDate(p.paid_on, lang)}</div>
                    <div className="text-xs text-gray-500">
                      {[p.period_month ? `${t.forMonth} ${formatPeriodMonth(p.period_month, lang)}` : '', p.method ?? '']
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    {p.note ? <div className="text-xs italic text-gray-500">{p.note}</div> : null}
                  </div>
                  <div className="shrink-0 font-semibold text-emerald-600">{formatMoney(p.amount)}</div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="space-y-1 text-center text-xs text-gray-500">
          {(tenant.owner_email || tenant.company_phone) && (
            <p>
              {t.contact}{' '}
              {tenant.owner_email ? (
                <a href={`mailto:${tenant.owner_email}`} className="font-semibold text-gray-700 hover:underline">
                  {tenant.owner_email}
                </a>
              ) : null}
              {tenant.owner_email && tenant.company_phone ? ' · ' : ''}
              {tenant.company_phone ? (
                <a href={`tel:${tenant.company_phone}`} className="font-semibold text-gray-700 hover:underline">
                  {tenant.company_phone}
                </a>
              ) : null}
            </p>
          )}
          <p>{t.privacy}</p>
        </footer>
      </div>
    </div>
  )
}
