import Link from 'next/link'
import { formatClock as formatTime } from '@/lib/daily-schedule/build'
import type { DashLang } from '@/lib/i18n/dashboard'

const TEXT = {
  en: { today: 'Today', pickups: 'Pickups', returns: 'Returns', noPickups: 'No pickups today', noReturns: 'No returns today', recalls: 'Open safety recalls', doNotDrive: 'Do not drive', jobs: "Today's jobs" },
  es: { today: 'Hoy', pickups: 'Entregas', returns: 'Devoluciones', noPickups: 'Sin entregas hoy', noReturns: 'Sin devoluciones hoy', recalls: 'Recalls de seguridad abiertos', doNotDrive: 'No manejar', jobs: 'Tareas de hoy' },
}

export interface TodayItem {
  id: string
  customer: string
  vehicle: string
  time: string | null
  bookingCode: string | null
}

export interface OpenRecall {
  id: number
  carId: number
  vehicle: string
  component: string | null
  parkIt: boolean
}

interface Props {
  pickups: TodayItem[]
  returns: TodayItem[]
  recalls: OpenRecall[]
  lang?: DashLang
}

function ItemList({ title, items, empty }: { title: string; items: TodayItem[]; empty: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[12px] font-semibold text-white/70">{title}</span>
        <span className="text-[12px] text-white/50 tabular-nums">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <div className="text-[12px] text-white/40 py-1">{empty}</div>
      ) : (
        <ul className="space-y-1">
          {items.map((i) => (
            <li key={i.id}>
              <Link
                href={`/dashboard/bookings?q=${encodeURIComponent(i.bookingCode ?? i.customer)}`}
                className="flex items-center justify-between gap-3 px-2.5 py-2 -mx-2.5 rounded-lg hover:bg-white/[0.05] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[13px] text-white font-medium truncate">{i.customer}</div>
                  <div className="text-[12px] text-white/55 truncate">{i.vehicle}</div>
                </div>
                {formatTime(i.time) && (
                  <span className="text-[12px] text-white/60 tabular-nums shrink-0">{formatTime(i.time)}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function TodayPanel({ pickups, returns, recalls, lang = 'en' }: Props) {
  const t = TEXT[lang]
  return (
    <div className="glass rounded-2xl p-6 border border-white/[0.10] space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-white font-bold text-sm">{t.today}</h3>
        {(pickups.length > 0 || returns.length > 0) && (
          <Link href="/dashboard/jobs" className="text-[12px] font-semibold text-white/50 hover:text-white transition-colors">
            {t.jobs} →
          </Link>
        )}
      </div>
      <ItemList title={t.pickups} items={pickups} empty={t.noPickups} />
      <div className="border-t border-white/[0.06]" />
      <ItemList title={t.returns} items={returns} empty={t.noReturns} />

      {recalls.length > 0 && (
        <>
          <div className="border-t border-white/[0.06]" />
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold text-amber-300/90">{t.recalls}</span>
              <span className="text-[12px] text-amber-300/80 tabular-nums">{recalls.length}</span>
            </div>
            <ul className="space-y-1">
              {recalls.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/dashboard/fleet/${r.carId}`}
                    className="block px-2.5 py-2 -mx-2.5 rounded-lg hover:bg-white/[0.05] transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-white font-medium truncate">{r.vehicle}</span>
                      {r.parkIt && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-red-300 bg-red-500/15 px-1.5 py-0.5 rounded shrink-0">
                          {t.doNotDrive}
                        </span>
                      )}
                    </div>
                    {r.component && <div className="text-[12px] text-white/55 truncate">{r.component}</div>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  )
}
