'use client'

import type { Reservation } from '@/lib/supabase/types'
import { formatDate, formatMoney } from '@/lib/utils/format'

interface Props {
  renewals: Reservation[]
  carName: (carId: number | null) => string
  today: string
  onRenew: (r: Reservation) => void
}

/** Long (monthly) rentals ending soon with no next period booked yet. */
export default function RenewalsBanner({ renewals, carName, today, onRenew }: Props) {
  if (renewals.length === 0) return null
  return (
    <div className="mb-4 md:mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
      <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300/90">
        Monthly rentals to renew ({renewals.length})
      </div>
      <p className="text-white/55 text-xs mt-1">
        These end soon and have no next period yet. Renew once the customer pays: it creates the next period and marks this one completed.
      </p>
      <ul className="mt-3 divide-y divide-white/[0.07]">
        {renewals.map((r) => {
          const overdue = (r.return_date ?? '') < today
          return (
            <li key={r.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {r.customer_name || 'Customer'}
                  <span className="text-white/50 font-medium"> · {carName(r.car_id)}</span>
                </div>
                <div className={`text-xs mt-0.5 ${overdue ? 'text-red-300' : 'text-white/55'}`}>
                  {overdue ? 'Ended' : 'Ends'} {formatDate(r.return_date)} · {formatMoney(r.total_amount)}
                </div>
              </div>
              <button
                onClick={() => onRenew(r)}
                className="shrink-0 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-white/90 transition-colors"
              >
                Renew
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
