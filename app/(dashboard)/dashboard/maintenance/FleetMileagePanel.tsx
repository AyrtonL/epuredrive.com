'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { CarService, Car } from '@/lib/supabase/types'
import type { DashLang } from '@/lib/i18n/dashboard'
import { MAINTENANCE_TEXT, formatDay } from '@/lib/i18n/maintenance'
import { todayISO } from '@/lib/finance/revenue'
import { currentReminders, carDue } from '@/lib/maintenance/reminders'
import { updateCarMileage } from './actions'
import ServiceModal from './ServiceModal'
import { useToast } from '@/components/ui/Toast'
import { carDisplayName } from '@/lib/utils/car-display-name'

interface Props {
  /** Vehicles in the active fleet (retired ones are left out). */
  cars: Car[]
  /** Every vehicle, so the form can show the one a record belongs to. */
  allCars: Car[]
  services: CarService[]
  lang: DashLang
}

export default function FleetMileagePanel({ cars, allCars, services, lang }: Props) {
  const t = MAINTENANCE_TEXT[lang]
  const today = todayISO()
  const reminders = currentReminders(services)
  const router = useRouter()
  const toast = useToast()
  const [editingCarId, setEditingCarId] = useState<number | null>(null)
  const [mileageInput, setMileageInput] = useState('')
  const [isPending, startTransition] = useTransition()
  const [modalOpen, setModalOpen] = useState(false)
  const [preselectedCarId, setPreselectedCarId] = useState<number | null>(null)

  function openMileageEdit(car: Car) {
    setEditingCarId(car.id)
    setMileageInput(car.mileage != null ? String(car.mileage) : '')
  }

  function saveMileage(carId: number) {
    const miles = Number(mileageInput)
    if (!Number.isFinite(miles) || miles <= 0) {
      toast.error(t.invalidMileage)
      return
    }
    const car = cars.find((c) => c.id === carId)
    if (car && car.mileage != null && miles < car.mileage) {
      toast.error(t.mileageBackwards(car.mileage.toLocaleString()))
      return
    }
    startTransition(async () => {
      const result = await updateCarMileage(carId, miles)
      if (result?.error) {
        toast.error(t.mileageFailed(result.error))
        return
      }
      setEditingCarId(null)
      toast.success(t.mileageUpdated)
      router.refresh()
    })
  }

  function openServiceForCar(carId: number) {
    setPreselectedCarId(carId)
    setModalOpen(true)
  }

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl md:rounded-3xl p-4 md:p-6 glass">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h3 className="text-sm font-bold text-white tracking-wide">{t.mileageTitle}</h3>
          <p className="text-[12px] text-white/50 mt-0.5">{t.mileageHint}</p>
        </div>
        <button
          onClick={() => { setPreselectedCarId(null); setModalOpen(true) }}
          className="bg-white text-black hover:bg-white/90 px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-white/10"
        >
          {t.logMaintenance}
        </button>
      </div>

      {cars.length === 0 ? (
        <p className="empty-state">{t.noActiveCars}</p>
      ) : (
      <div className="overflow-x-auto max-md:overflow-visible">
        <table className="m-cards w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] font-bold uppercase tracking-widest text-white/40 border-b border-white/10">
              <th className="pb-3 pr-4">{t.colVehicle}</th>
              <th className="pb-3 pr-4">{t.colMileage}</th>
              <th className="pb-3 pr-4">{t.colNextMi}</th>
              <th className="pb-3 pr-4">{t.colNextDate}</th>
              <th className="pb-3 pr-4">{t.colRemaining}</th>
              <th className="pb-3 pr-4">{t.colStatus}</th>
              <th className="pb-3 text-right">{t.colAction}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {cars.map(car => {
              const due = carDue(car.id, car.mileage, reminders, today)
              const { nextMileage, nextDate } = due
              const remaining = due.remainingMiles
              // Status counts both the date and the mileage reminder.
              const isOverdue = due.state === 'overdue'
              const isWarning = due.state === 'soon'
              const isOk = due.state === 'ok'
              const isEditingThis = editingCarId === car.id

              return (
                <tr key={car.id} className="hover:bg-white/5 transition-colors">
                  <td data-primary className="py-4 pr-4 font-semibold text-white">
                    {carDisplayName(car)}
                  </td>

                  <td data-label={t.colMileage} className="py-4 pr-4">
                    {isEditingThis ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={mileageInput}
                          onChange={e => setMileageInput(e.target.value)}
                          autoFocus
                          onKeyDown={e => {
                            if (e.key === 'Enter') saveMileage(car.id)
                            if (e.key === 'Escape') setEditingCarId(null)
                          }}
                          className="w-28 bg-white/10 border border-white/20 rounded-lg px-2.5 py-1 text-sm text-white focus:outline-none focus:ring-1 focus:ring-white/30"
                        />
                        <button
                          onClick={() => saveMileage(car.id)}
                          disabled={isPending}
                          className="text-xs font-bold text-green-400 hover:text-green-300 disabled:opacity-50"
                        >
                          {t.save}
                        </button>
                        <button
                          onClick={() => setEditingCarId(null)}
                          aria-label={t.cancel}
                          className="text-xs text-white/40 hover:text-white/70"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => openMileageEdit(car)}
                        className="flex items-center gap-2 group"
                      >
                        <span className="text-white/80 font-medium group-hover:text-white transition-colors">
                          {car.mileage != null ? `${car.mileage.toLocaleString()} mi` : '—'}
                        </span>
                        {car.telematics_device_id ? (
                          <span
                            className="ml-1 px-1.5 py-0.5 text-[10px] rounded bg-emerald-500/15 text-emerald-300"
                            title={t.autoHint}
                          >
                            {t.auto}
                          </span>
                        ) : (
                          <span
                            className="ml-1 px-1.5 py-0.5 text-[10px] rounded bg-white/5 text-white/40"
                            title={t.manualHint}
                          >
                            {t.manual}
                          </span>
                        )}
                        <span className="text-[10px] text-white/20 group-hover:text-white/50 transition-colors">✎</span>
                      </button>
                    )}
                  </td>

                  <td data-label={t.colNextMi} className="py-4 pr-4 text-white/70 font-medium">
                    {nextMileage != null
                      ? `${nextMileage.toLocaleString()} mi`
                      : <span className="text-white/25">—</span>}
                  </td>

                  <td data-label={t.colNextDate} className="py-4 pr-4 text-white/70">
                    {nextDate ? formatDay(nextDate, lang) : <span className="text-white/25">—</span>}
                  </td>

                  <td data-label={t.colRemaining} className="py-4 pr-4">
                    {remaining != null ? (
                      <span className={`font-medium ${
                        remaining <= 0 ? 'text-red-400' : remaining <= 1000 ? 'text-amber-400' : 'text-white/60'
                      }`}>
                        {remaining <= 0
                          ? t.milesOverdue(Math.abs(remaining).toLocaleString())
                          : `${remaining.toLocaleString()} mi`}
                      </span>
                    ) : <span className="text-white/25">—</span>}
                  </td>

                  <td data-badge className="py-4 pr-4">
                    {isOverdue && (
                      <span className="px-2 py-0.5 bg-red-500/15 text-red-400 rounded-full text-[10px] font-bold uppercase border border-red-500/25">
                        {t.badgeOverdue}
                      </span>
                    )}
                    {isWarning && (
                      <span className="px-2 py-0.5 bg-amber-500/15 text-amber-400 rounded-full text-[10px] font-bold uppercase border border-amber-500/25">
                        {t.badgeSoon}
                      </span>
                    )}
                    {isOk && (
                      <span className="px-2 py-0.5 bg-green-500/15 text-green-400 rounded-full text-[10px] font-bold uppercase border border-green-500/25">
                        {t.badgeOk}
                      </span>
                    )}
                    {due.state == null && <span className="text-white/20 text-xs">—</span>}
                  </td>

                  <td data-actions className="py-4 text-right">
                    <button
                      onClick={() => openServiceForCar(car.id)}
                      className="text-white/50 hover:text-white text-xs font-semibold transition-colors"
                    >
                      {t.logService}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      )}

      <ServiceModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        service={null}
        cars={allCars}
        preselectedCarId={preselectedCarId}
        lang={lang}
      />
    </div>
  )
}
