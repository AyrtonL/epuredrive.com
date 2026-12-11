'use client'

import { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { CarService, Car } from '@/lib/supabase/types'
import { createService, updateService, updateCarMileage } from './actions'
import ModalPortal from '@/components/ui/ModalPortal'
import DatePicker from '@/components/ui/DatePicker'
import { useToast } from '@/components/ui/Toast'
import { todayISO } from '@/lib/finance/revenue'
import { carDisplayName } from '@/lib/utils/car-display-name'
import type { DashLang } from '@/lib/i18n/dashboard'
import { MAINTENANCE_TEXT, SERVICE_TYPE_OPTIONS, serviceTypeLabel } from '@/lib/i18n/maintenance'
import { GENERAL_SERVICE_TYPE } from '@/lib/maintenance/reminders'

interface Props {
  isOpen: boolean
  onClose: () => void
  service?: CarService | null
  cars: Car[]
  preselectedCarId?: number | null
  lang?: DashLang
}

const num = (v: unknown): number | null => (v == null || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null)

export default function ServiceModal({ isOpen, onClose, service, cars, preselectedCarId, lang = 'en' }: Props) {
  const t = MAINTENANCE_TEXT[lang]
  const [isPending, startTransition] = useTransition()
  const [errorStr, setErrorStr] = useState<string | null>(null)
  const router = useRouter()
  const toast = useToast()

  const [formData, setFormData] = useState<Partial<CarService>>({})

  useEffect(() => {
    if (service) {
      setFormData(service)
    } else {
      const carId = preselectedCarId ?? undefined
      const car = carId ? cars.find(c => c.id === carId) : null
      setFormData({
        service_date: todayISO(),
        service_type: GENERAL_SERVICE_TYPE,
        car_id: carId,
        mileage: car?.mileage ?? undefined,
      })
    }
    setErrorStr(null)
  }, [service, isOpen, cars, preselectedCarId])

  if (!isOpen) return null

  const isEditing = !!service
  // Retired vehicles stay out of the list, except the one this record belongs to.
  const carOptions = cars.filter((c) => c.status !== 'retired' || c.id === formData.car_id)

  /**
   * Changing the mileage or the interval updates "Next at" when it was the
   * automatic value (mileage + interval), so an edited record does not keep a
   * stale reminder. A number typed by hand is left alone.
   */
  function setMileageFields(patch: { mileage?: number | undefined; mileage_interval?: number | undefined }) {
    setFormData((prev) => {
      const oldAuto = num(prev.mileage) != null && num(prev.mileage_interval) != null ? num(prev.mileage)! + num(prev.mileage_interval)! : null
      const next = { ...prev, ...patch }
      if (prev.next_service_mileage != null && num(prev.next_service_mileage) === oldAuto) {
        next.next_service_mileage = undefined
      }
      return next
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorStr(null)

    if (!formData.car_id) {
      setErrorStr(t.errVehicle)
      return
    }
    if (!formData.service_date) {
      setErrorStr(t.errDate)
      return
    }

    const serviceMileage = num(formData.mileage)
    const interval = num(formData.mileage_interval)
    const nextMileage = num(formData.next_service_mileage) ?? (serviceMileage != null && interval ? serviceMileage + interval : null)

    const dataToSubmit: Omit<CarService, 'id' | 'tenant_id'> = {
      car_id: Number(formData.car_id),
      service_date: formData.service_date,
      // The column is required: an empty choice is "general maintenance".
      // (Saving General Maintenance used to fail because it sent nothing.)
      service_type: formData.service_type || GENERAL_SERVICE_TYPE,
      description: formData.description || null,
      cost: num(formData.cost),
      mileage: serviceMileage,
      mileage_interval: interval,
      provider: formData.provider || null,
      next_service_date: formData.next_service_date || null,
      next_service_mileage: nextMileage,
      notes: formData.notes || null,
    }

    startTransition(async () => {
      try {
        let result
        if (isEditing && service?.id) {
          result = await updateService(service.id, dataToSubmit)
        } else {
          result = await createService(dataToSubmit as any)
        }

        if (result.error) {
          setErrorStr(result.error)
          return
        }

        // Auto-update car odometer if service mileage is higher than recorded
        if (serviceMileage && formData.car_id) {
          const car = cars.find(c => c.id === Number(formData.car_id))
          if (!car?.mileage || serviceMileage > car.mileage) {
            const mileageResult = await updateCarMileage(Number(formData.car_id), serviceMileage)
            if (mileageResult.error) {
              toast.error(t.odometerFailed(mileageResult.error))
            }
          }
        }

        onClose()
        router.refresh()
      } catch (err) {
        setErrorStr(err instanceof Error ? err.message : t.errUnexpected)
      }
    })
  }

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
        <div className="glass w-full max-w-xl rounded-t-3xl sm:rounded-3xl max-sm:bg-none max-sm:bg-[#0d0d0d] border border-white/10 shadow-2xl animate-fade-in-up mt-auto sm:my-auto">

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/5 rounded-t-3xl">
            <h3 className="text-lg font-bold text-white tracking-wide">
              {isEditing ? t.formEdit : t.formNew}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="text-white/40 hover:text-white transition-colors p-1"
            >
              ✕
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
            {errorStr && (
              <div className="p-4 bg-red-500/20 text-red-300 rounded-xl text-sm border border-red-500/30">
                {errorStr}
              </div>
            )}

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1 sm:col-span-1">
                  <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">
                    {t.vehicle} <span className="text-primary">*</span>
                  </label>
                  <select
                    value={formData.car_id || ''}
                    onChange={e => {
                      const carId = Number(e.target.value)
                      const car = cars.find(c => c.id === carId)
                      setFormData({ ...formData, car_id: carId, mileage: car?.mileage ?? undefined, next_service_mileage: isEditing ? formData.next_service_mileage : undefined })
                    }}
                    className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                  >
                    <option value="" disabled className="bg-[#0d0d0d]">{t.chooseVehicle}</option>
                    {carOptions.map(c => (
                      <option key={c.id} value={c.id} className="bg-[#0d0d0d]">
                        {carDisplayName(c)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.mileageAtService}</label>
                  <input
                    type="number" min="0" placeholder="24500"
                    value={formData.mileage ?? ''}
                    onChange={e => setMileageFields({ mileage: e.target.value === '' ? undefined : Number(e.target.value) })}
                    className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.serviceType}</label>
                  <select
                    value={formData.service_type || GENERAL_SERVICE_TYPE}
                    onChange={e => setFormData({ ...formData, service_type: e.target.value })}
                    className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                  >
                    {SERVICE_TYPE_OPTIONS.map((type) => (
                      <option key={type} value={type} className="bg-[#0d0d0d]">{serviceTypeLabel(type, lang)}</option>
                    ))}
                    {formData.service_type && !SERVICE_TYPE_OPTIONS.includes(formData.service_type) && (
                      <option value={formData.service_type} className="bg-[#0d0d0d]">{serviceTypeLabel(formData.service_type, lang)}</option>
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.provider}</label>
                  <input
                    type="text" placeholder={t.providerPlaceholder}
                    value={formData.provider || ''}
                    onChange={e => setFormData({ ...formData, provider: e.target.value })}
                    className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">
                    {t.date} <span className="text-primary">*</span>
                  </label>
                  <DatePicker
                    value={formData.service_date || ''}
                    onChange={(v) => setFormData({ ...formData, service_date: v })}
                    clearable={false}
                    className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.cost}</label>
                  <input
                    type="number" step="0.01" min="0" placeholder={t.optional}
                    value={formData.cost ?? ''}
                    onChange={e => setFormData({ ...formData, cost: e.target.value === '' ? undefined : Number(e.target.value) })}
                    className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                  />
                  <p className="text-[11px] text-white/40">{t.costHint}</p>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.description}</label>
                <textarea
                  placeholder={t.descriptionPlaceholder} rows={3}
                  value={formData.description || ''}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.notes}</label>
                <textarea
                  placeholder={t.notesPlaceholder} rows={2}
                  value={formData.notes || ''}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white resize-none"
                />
              </div>

              <div className="pt-4 border-t border-white/5">
                <h4 className="text-[10px] font-bold text-primary uppercase tracking-[0.2em] mb-1">{t.remindersTitle}</h4>
                <p className="text-[12px] text-white/45 mb-4">{t.remindersHint}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.interval}</label>
                    <input
                      type="number" min="0" step="1" placeholder="5000"
                      value={formData.mileage_interval ?? ''}
                      onChange={e => setMileageFields({ mileage_interval: e.target.value === '' ? undefined : Number(e.target.value) })}
                      className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.nextAt}</label>
                    <input
                      type="number"
                      placeholder={formData.mileage && formData.mileage_interval ? String(Number(formData.mileage) + Number(formData.mileage_interval)) : 'auto'}
                      value={formData.next_service_mileage ?? ''}
                      onChange={e => setFormData({ ...formData, next_service_mileage: e.target.value === '' ? undefined : Number(e.target.value) })}
                      className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{t.dueDate}</label>
                    <DatePicker
                      value={formData.next_service_date || ''}
                      onChange={(v) => setFormData({ ...formData, next_service_date: v })}
                      className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="bg-white/5 text-white/80 hover:bg-white/10 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="bg-white text-black hover:bg-white/90 px-6 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-50"
              >
                {isPending ? t.saving : isEditing ? t.saveChanges : t.logRecord}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  )
}
