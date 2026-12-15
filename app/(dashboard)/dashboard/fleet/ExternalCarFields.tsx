'use client'

// "Rented from someone else" + "Show on my booking site" fields, shared by the
// Add/Edit vehicle modal and the vehicle page. An external car is one the
// operator rents in (not owned, not on consignment) to cover a booking: every
// confirmed booking on it adds days × daily cost as an expense (DB trigger,
// migration 20261215170000_external_cars.sql).

export interface ExternalCarValue {
  is_external?: boolean | null
  external_daily_cost?: number | null
  external_source?: string | null
  hide_from_site?: boolean | null
}

interface Props {
  value: ExternalCarValue
  onChange: (patch: Partial<ExternalCarValue>) => void
}

const INPUT =
  'w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white'

export default function ExternalCarFields({ value, onChange }: Props) {
  const external = !!value.is_external

  return (
    <div className="md:col-span-2 col-span-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-4">
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={external}
          onChange={(e) =>
            onChange(
              e.target.checked
                ? { is_external: true, hide_from_site: true }
                : { is_external: false },
            )
          }
          className="mt-0.5 h-4 w-4 accent-white"
        />
        <span>
          <span className="block text-sm font-semibold text-white">Rented from someone else</span>
          <span className="block text-xs text-white/50 mt-0.5">
            A car you rent in to cover a booking, not yours and not on consignment. What you pay for it is added to
            Expenses for each booking on it.
          </span>
        </span>
      </label>

      {external && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">What you pay per day ($)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              placeholder="e.g. 80"
              value={value.external_daily_cost ?? ''}
              onChange={(e) => onChange({ external_daily_cost: e.target.value === '' ? null : Number(e.target.value) })}
              className={INPUT}
            />
            <p className="text-[10px] text-white/35">The daily rate above is what you charge your customer.</p>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Rented from (optional)</label>
            <input
              type="text"
              maxLength={120}
              placeholder="e.g. Carlos, Enterprise"
              value={value.external_source ?? ''}
              onChange={(e) => onChange({ external_source: e.target.value })}
              className={INPUT}
            />
          </div>
        </div>
      )}

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={!value.hide_from_site}
          onChange={(e) => onChange({ hide_from_site: !e.target.checked })}
          className="mt-0.5 h-4 w-4 accent-white"
        />
        <span>
          <span className="block text-sm font-semibold text-white">Show on my booking site</span>
          <span className="block text-xs text-white/50 mt-0.5">
            When off, customers can&apos;t see or book this car online. You can still add bookings for it here.
          </span>
        </span>
      </label>
    </div>
  )
}
