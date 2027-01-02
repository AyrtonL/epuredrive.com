import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { buildOwnerPortalMetadata } from '@/lib/utils/fleet-metadata'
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

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ slug: string; token: string }>
  searchParams: Promise<{ m?: string }>
}

// A personal link: kept out of search engines (noindex, nofollow). Its share
// preview names only the company, never the owner, cars, amounts or token.
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug } = await props.params
  const supabase = await createClient()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('name, brand_name')
    .eq('slug', slug)
    .maybeSingle()
  return buildOwnerPortalMetadata(tenant?.brand_name || tenant?.name || null, await getSiteLang())
}

const HISTORY_MONTHS = 12

const COPY = {
  en: {
    invalid: 'This link is no longer valid. Ask the company for a new one.',
    statement: 'Owner statement',
    hi: (name: string) => `Hi ${name}`,
    intro: 'Your cars, what they earned and your share. Updated as trips finish.',
    yourShare: 'Your share',
    youOwe: 'You owe',
    revenue: 'Completed trips revenue',
    yourExpenses: 'Your part of expenses',
    trips: 'Trips completed',
    inProgress: 'Your share of trips in progress',
    cars: 'Your cars',
    split: 'Your split',
    expensesShort: 'expenses',
    noCars: 'No cars are assigned to you yet.',
    expenses: 'Expenses this month',
    noExpenses: 'No expenses this month.',
    yourPart: 'Your part',
    of: 'of',
    thisExpense: 'This expense',
    usual: 'usual',
    history: 'Last 12 months',
    month: 'Month',
    total: 'All time',
    totalNote: 'Your share of every completed trip so far, after your part of expenses.',
    payments: 'Payments received',
    paidToDate: 'Paid to you so far',
    stillOwed: 'Still to be paid',
    paidAhead: 'Paid ahead',
    forMonth: 'for',
    owedNote: 'Your all-time share minus the payments above.',
    contact: 'Questions about this statement?',
    privacy: 'Renter names and contact details are never shown here.',
  },
  es: {
    invalid: 'Este enlace ya no es válido. Pide uno nuevo a la empresa.',
    statement: 'Estado de cuenta del dueño',
    hi: (name: string) => `Hola ${name}`,
    intro: 'Tus autos, lo que generaron y tu parte. Se actualiza cuando terminan los viajes.',
    yourShare: 'Tu parte',
    youOwe: 'Debes',
    revenue: 'Ingresos de viajes terminados',
    yourExpenses: 'Tu parte de los gastos',
    trips: 'Viajes terminados',
    inProgress: 'Tu parte de viajes en curso',
    cars: 'Tus autos',
    split: 'Tu porcentaje',
    expensesShort: 'gastos',
    noCars: 'Todavía no tienes autos asignados.',
    expenses: 'Gastos del mes',
    noExpenses: 'No hay gastos este mes.',
    yourPart: 'Tu parte',
    of: 'de',
    thisExpense: 'Este gasto',
    usual: 'normal',
    history: 'Últimos 12 meses',
    month: 'Mes',
    total: 'Total histórico',
    totalNote: 'Tu parte de todos los viajes terminados hasta hoy, después de tu parte de los gastos.',
    payments: 'Pagos recibidos',
    paidToDate: 'Pagado hasta hoy',
    stillOwed: 'Pendiente de pago',
    paidAhead: 'Pagado por adelantado',
    forMonth: 'por',
    owedNote: 'Tu parte total histórica menos los pagos de arriba.',
    contact: '¿Preguntas sobre este estado de cuenta?',
    privacy: 'Aquí nunca se muestran nombres ni datos de contacto de los clientes.',
  },
} as const

const money = (n: number) => formatMoney(n, { cents: false })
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
    <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4 pt-24">
      <div className="bg-white rounded-2xl shadow-sm p-8 max-w-sm w-full text-center">
        <p className="text-gray-700 font-semibold">{text}</p>
      </div>
    </div>
  )
}

function Stat({ label, value, tone = 'text-gray-900' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{label}</div>
      <div className={`mt-1 text-xl font-black tracking-tight ${tone}`}>{value}</div>
    </div>
  )
}

export default async function OwnerPortalPage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const lang = await getSiteLang()
  const t = COPY[lang]
  const data = await loadOwnerPortal(createAdminClient(), params.token, params.slug)
  if (!data.ok) return <Message text={t.invalid} />

  const { owner, tenant, consignments, cars, reservations, expenses, payouts } = data
  const company = tenant.brand_name || tenant.name || ''
  const currentMonth = todayISO().slice(0, 7)
  const months = recentMonths(currentMonth, HISTORY_MONTHS)
  const month = isMonth(searchParams.m) && months.includes(searchParams.m) ? searchParams.m : currentMonth

  const carName = new Map(cars.map((c) => [c.id, carDisplayName(c)]))
  const nameOf = (id: number | null) => (id != null ? carName.get(id) ?? '' : '')

  const statement = ownerMonthStatement(consignments, reservations, expenses, month)
  const history = months.map((m) => ownerMonthStatement(consignments, reservations, expenses, m))
  const lines = owner.portal_show_expenses === false ? [] : ownerExpenseLines(statement, expenses)
  const allTime = consignments
    .map((c) => computeCarPayout(c, reservations, expenses, '0001-01-01', '9999-12-31'))
    .reduce((s, c) => s + c.ownerShare, 0)

  const paidTotal = paidByOwner(payouts).get(owner.id) ?? 0
  const owed = ownerBalance(allTime, paidTotal)

  const owes = statement.ownerShare < 0
  const base = `?m=`

  return (
    <div className="min-h-screen bg-gray-100 px-4 pb-16 pt-28 text-gray-900">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header */}
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            {tenant.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={tenant.logo_url} alt={company} className="h-10 w-10 rounded-xl object-contain" />
            ) : null}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                {company} · {t.statement}
              </div>
              <h1 className="text-2xl font-black tracking-tight">{t.hi(owner.name)}</h1>
            </div>
          </div>
          <p className="mt-3 text-sm text-gray-600">{t.intro}</p>

          {/* Month picker */}
          <nav className="mt-5 flex gap-2 overflow-x-auto pb-1" aria-label={t.month}>
            {months.map((m) => (
              <a
                key={m}
                href={`${base}${m}`}
                aria-current={m === month ? 'page' : undefined}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  m === month ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-400'
                }`}
              >
                {monthLabel(m, lang, true)}
              </a>
            ))}
          </nav>
        </div>

        {/* Month summary */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-gray-700">{monthLabel(month, lang)}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label={owes ? t.youOwe : t.yourShare}
              value={money(Math.abs(statement.ownerShare))}
              tone={owes ? 'text-red-600' : 'text-emerald-600'}
            />
            <Stat label={t.revenue} value={money(statement.earnedGross)} />
            <Stat label={t.yourExpenses} value={statement.ownerExpenses > 0 ? `-${money(statement.ownerExpenses)}` : money(0)} />
            <Stat label={t.trips} value={String(statement.trips)} />
          </div>
          {statement.activeOwnerShare > 0 && (
            <p className="text-xs text-gray-500">
              {t.inProgress}: <span className="font-semibold text-amber-600">{money(statement.activeOwnerShare)}</span>
            </p>
          )}
        </section>

        {/* Per car */}
        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-bold text-gray-700">{t.cars}</h2>
          {statement.cars.length === 0 ? (
            <p className="text-sm text-gray-500">{t.noCars}</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {statement.cars.map((c) => (
                <li key={c.consignment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-semibold">{nameOf(c.consignment.car_id)}</div>
                    <div className="text-xs text-gray-500">
                      {t.split}: {c.ownerPct}%
                      {c.ownerExpensePct !== c.ownerPct ? ` · ${c.ownerExpensePct}% ${t.expensesShort}` : ''}
                      {' · '}
                      {c.trips} {t.trips.toLowerCase()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-black ${c.ownerShare < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                      {c.ownerShare < 0 ? `-${money(-c.ownerShare)}` : money(c.ownerShare)}
                    </div>
                    <div className="text-xs text-gray-500">
                      {money(c.earnedGross)}
                      {c.ownerExpenses > 0 ? ` · -${money(c.ownerExpenses)}` : ''}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Expense lines */}
        {owner.portal_show_expenses !== false && (
          <section className="rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-sm font-bold text-gray-700">{t.expenses}</h2>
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
          </section>
        )}

        {/* History */}
        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-bold text-gray-700">{t.history}</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-gray-500">
                <th className="pb-2 font-semibold">{t.month}</th>
                <th className="pb-2 text-right font-semibold">{t.revenue}</th>
                <th className="pb-2 text-right font-semibold">{t.yourShare}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {history.map((h) => (
                <tr key={h.month}>
                  <td className="py-2">
                    <a href={`${base}${h.month}`} className="hover:underline">
                      {monthLabel(h.month, lang)}
                    </a>
                  </td>
                  <td className="py-2 text-right text-gray-600">{money(h.earnedGross)}</td>
                  <td className={`py-2 text-right font-semibold ${h.ownerShare < 0 ? 'text-red-600' : ''}`}>
                    {h.ownerShare < 0 ? `-${money(-h.ownerShare)}` : money(h.ownerShare)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-5 flex items-baseline justify-between border-t border-gray-100 pt-4">
            <div>
              <div className="text-sm font-bold">{t.total}</div>
              <div className="text-xs text-gray-500">{t.totalNote}</div>
            </div>
            <div className={`text-lg font-black ${allTime < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {allTime < 0 ? `-${money(-allTime)}` : money(allTime)}
            </div>
          </div>
        </section>

        {/* Payments received: shown once the company records one */}
        {payouts.length > 0 && (
          <section className="rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-sm font-bold text-gray-700">{t.payments}</h2>
            <div className="mb-4 grid grid-cols-2 gap-3">
              <Stat label={t.paidToDate} value={money(paidTotal)} />
              <Stat
                label={owed < 0 ? t.paidAhead : t.stillOwed}
                value={money(Math.abs(owed))}
                tone={owed > 0 ? 'text-amber-600' : 'text-gray-900'}
              />
            </div>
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
            <p className="mt-3 text-xs text-gray-500">{t.owedNote}</p>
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
