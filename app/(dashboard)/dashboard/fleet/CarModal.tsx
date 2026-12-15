'use client'

import { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { Car } from '@/lib/supabase/types'
import { createCar, updateCar } from './actions'
import ModalPortal from '@/components/ui/ModalPortal'
import ImageUploader from './ImageUploader'
import { COMMON_CAR_COLORS } from '@/lib/constants/car-colors'
import ExternalCarFields from './ExternalCarFields'

interface Props {
  isOpen: boolean
  onClose: () => void
  car?: Car | null // null means creating
  /** False until the cars.tire_size column exists; the field is hidden then. */
  tireSizeSupported?: boolean
}

export default function CarModal({ isOpen, onClose, car, tireSizeSupported = false }: Props) {
  const [isPending, startTransition] = useTransition()
  const [errorStr, setErrorStr] = useState<string | null>(null)
  const [isDecoding, setIsDecoding] = useState(false)
  const router = useRouter()

  const [formData, setFormData] = useState<Partial<Car>>({})
  const [showCustomColor, setShowCustomColor] = useState(false)
  const [featuresText, setFeaturesText] = useState('')

  useEffect(() => {
    if (car) {
      setFormData(car)
      setFeaturesText(Array.isArray(car.features) ? car.features.join(', ') : '')
      setShowCustomColor(!!(car as any).color && !COMMON_CAR_COLORS.includes((car as any).color))
    } else {
      setFormData({
        status: 'active',
        category: 'economy',
      })
      setFeaturesText('')
      setShowCustomColor(false)
    }
    setErrorStr(null)
  }, [car, isOpen])

  if (!isOpen) return null

  const isEditing = !!car

  async function decodeVin() {
    const vin = (formData.vin || '').trim()
    if (!vin || vin.length < 11) {
      setErrorStr('Enter a valid VIN (min 11 characters).')
      return
    }
    setIsDecoding(true)
    setErrorStr(null)
    try {
      const res = await fetch(
        `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`
      )
      const json = await res.json()
      const r = json.Results?.[0] || {}
      const updates: Partial<Car> = {}

      const make  = (r.Make      || '').trim()
      const model = (r.Model     || '').trim()
      const year  = (r.ModelYear || '').trim()
      if (make)  updates.make  = make
      if (model) updates.model = model
      if (year)  updates.year  = Number(year)

      const hp = (r.EngineHP || '').trim()
      if (hp && hp !== '0') updates.hp = `${hp} HP`

      const seats = (r.Seats || r.NumberOfSeats || '').trim()
      if (seats && seats !== '0') updates.seats = Number(seats)

      const transStyle  = (r.TransmissionStyle  || '').toLowerCase()
      const transSpeeds = (r.TransmissionSpeeds || '').trim()
      let transLabel = ''
      if (transStyle.includes('manual'))                     transLabel = 'Manual'
      else if (transStyle.includes('continuously variable')) transLabel = 'CVT'
      else if (transStyle.includes('automatic') && transSpeeds && transSpeeds !== '0')
                                                             transLabel = `${transSpeeds}-Speed`
      else if (transStyle.includes('automatic'))             transLabel = 'Auto'
      if (transLabel) updates.transmission = transLabel

      setFormData(prev => ({ ...prev, ...updates }))
    } catch {
      setErrorStr('VIN decode failed. Check your connection.')
    } finally {
      setIsDecoding(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorStr(null)

    // Ensure required fields
    if (!formData.make || !formData.model) {
      setErrorStr('Make and Model are required.')
      return
    }
    if (formData.is_external && !(Number(formData.external_daily_cost) > 0)) {
      setErrorStr('Enter what you pay per day for this rented-in car.')
      return
    }

    // Parse a numeric field to a number, preserving a legitimate 0 (a promo
    // rate or a brand-new 0-mile car). Only empty/invalid input becomes null.
    const numOrNull = (v: string | number | null | undefined): number | null => {
      if (v === '' || v == null) return null
      const n = Number(v)
      return Number.isFinite(n) ? n : null
    }

    // NOTE: telematics_device_id / last_seen_at / last_lat / last_lon are
    // deliberately NOT included. They are owned by the Bouncie webhook/cron.
    // Omitting them means an edit never touches (and never wipes) a car's
    // device binding or last-known GPS. New cars default these to null in the DB.
    const dataToSubmit: Partial<Omit<Car, 'id' | 'tenant_id'>> = {
      make: formData.make,
      model: formData.model,
      model_full: formData.model_full || null,
      year: numOrNull(formData.year),
      daily_rate: numOrNull(formData.daily_rate),
      category: formData.category || 'economy',
      status: formData.status || 'active',
      image_url: formData.image_url || null,
      gallery: formData.gallery || null,
      badge: formData.badge || null,
      seats: numOrNull(formData.seats),
      transmission: formData.transmission || null,
      hp: formData.hp || null,
      features: (() => {
        const list = featuresText.split(',').map(f => f.trim()).filter(Boolean).slice(0, 20)
        return list.length > 0 ? list : null
      })(),
      description: formData.description || null,
      turo_vehicle_id: formData.turo_vehicle_id || null,
      mileage: numOrNull(formData.mileage),
      vin: formData.vin || null,
      color: formData.color || null,
      plate: formData.plate || null,
      is_external: !!formData.is_external,
      external_daily_cost: formData.is_external ? numOrNull(formData.external_daily_cost) : null,
      external_source: formData.is_external ? formData.external_source?.trim().slice(0, 120) || null : null,
      hide_from_site: !!formData.hide_from_site,
      ...(tireSizeSupported
        ? { tire_size: formData.tire_size?.trim() || null, tire_size_rear: formData.tire_size_rear?.trim() || null }
        : {}),
    }

    startTransition(async () => {
      let result;
      if (isEditing && car?.id) {
        result = await updateCar(car.id, dataToSubmit)
      } else {
        result = await createCar(dataToSubmit as any)
      }

      if (result.error) {
        setErrorStr(result.error)
      } else {
        router.refresh()
        onClose()
      }
    })
  }

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="glass w-full max-w-2xl rounded-t-3xl sm:rounded-3xl max-sm:bg-none max-sm:bg-[#0d0d0d] border border-white/10 shadow-2xl overflow-hidden animate-fade-in-up mt-auto sm:my-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-white/10 bg-white/5">
          <h3 className="text-lg font-bold text-white tracking-wide">
            {isEditing ? 'Edit Vehicle' : 'Add New Vehicle'}
          </h3>
          <button 
            onClick={onClose}
            className="text-white/40 hover:text-white transition-colors p-1"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-6 max-h-[80dvh] sm:max-h-[75vh] overflow-y-auto custom-scrollbar">
          {errorStr && (
            <div className="p-4 bg-red-500/20 text-red-300 rounded-xl text-sm border border-red-500/30">
              {errorStr}
            </div>
          )}

          <ImageUploader
            images={[
              ...(formData.image_url ? [formData.image_url] : []),
              ...(formData.gallery || []),
            ].filter(Boolean)}
            onChange={(urls) => {
              setFormData(prev => ({
                ...prev,
                image_url: urls[0] || null,
                gallery: urls.slice(1).length > 0 ? urls.slice(1) : null,
              }))
            }}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Core Info */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Make</label>
              <input 
                type="text" required placeholder="e.g. Porsche"
                value={formData.make || ''} 
                onChange={e => setFormData({...formData, make: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white" 
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Model</label>
              <input 
                type="text" required placeholder="e.g. 911"
                value={formData.model || ''} 
                onChange={e => setFormData({...formData, model: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white" 
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Full Name (Optional)</label>
              <input 
                type="text" placeholder="e.g. 911 Carrera S"
                value={formData.model_full || ''} 
                onChange={e => setFormData({...formData, model_full: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white" 
              />
            </div>

            {/* Price & Details */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Daily Rate ($)</label>
              <input 
                type="number" step="0.01" min="0" required
                value={formData.daily_rate || ''} 
                onChange={e => setFormData({...formData, daily_rate: Number(e.target.value)})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white" 
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Year</label>
              <input 
                type="number" min="1900" max="2100"
                value={formData.year || ''} 
                onChange={e => setFormData({...formData, year: Number(e.target.value)})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white" 
              />
            </div>


            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Category</label>
              <select 
                value={formData.category || 'economy'} 
                onChange={e => setFormData({...formData, category: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              >
                <option value="economy" className="bg-[#0d0d0d]">Economy</option>
                <option value="luxury" className="bg-[#0d0d0d]">Luxury</option>
                <option value="sports" className="bg-[#0d0d0d]">Sports</option>
                <option value="suv" className="bg-[#0d0d0d]">SUV</option>
              </select>
            </div>
            
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Status</label>
              <select 
                value={formData.status || 'active'} 
                onChange={e => setFormData({...formData, status: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              >
                <option value="active" className="bg-[#0d0d0d]">Active</option>
                <option value="maintenance" className="bg-[#0d0d0d]">Maintenance</option>
                <option value="retired" className="bg-[#0d0d0d]">Retired</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Color</label>
              <select
                value={showCustomColor ? 'Other' : ((formData as any).color || '')}
                onChange={e => {
                  const val = e.target.value
                  if (val === 'Other') {
                    setShowCustomColor(true)
                    setFormData({...formData, color: ''} as any)
                  } else {
                    setShowCustomColor(false)
                    setFormData({...formData, color: val} as any)
                  }
                }}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              >
                <option value="" className="bg-[#0d0d0d]">Select color...</option>
                {COMMON_CAR_COLORS.map(c => (
                  <option key={c} value={c} className="bg-[#0d0d0d]">{c}</option>
                ))}
                <option value="Other" className="bg-[#0d0d0d]">Other...</option>
              </select>
              {showCustomColor && (
                <input
                  type="text" placeholder="Enter custom color..."
                  autoFocus
                  value={(formData as any).color || ''}
                  onChange={e => setFormData({...formData, color: e.target.value} as any)}
                  className="w-full mt-2 bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                />
              )}
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">License Plate</label>
              <input
                type="text" placeholder="e.g. ABC1234"
                value={(formData as any).plate || ''}
                onChange={e => setFormData({...formData, plate: e.target.value} as any)}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">VIN</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="e.g. 1HGBH41JXMN109186"
                  value={formData.vin || ''}
                  onChange={e => setFormData({ ...formData, vin: e.target.value })}
                  className="flex-1 min-w-0 bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
                />
                <button
                  type="button"
                  onClick={decodeVin}
                  disabled={isDecoding}
                  className="bg-white/10 hover:bg-white/20 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  {isDecoding ? 'Decoding…' : '🔍 Decode VIN'}
                </button>
              </div>
            </div>

            {tireSizeSupported && (
            <>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Tire size (front)</label>
              <input
                type="text" maxLength={40} placeholder="e.g. 255/55R19"
                value={formData.tire_size || ''}
                onChange={e => setFormData({...formData, tire_size: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              />
              <p className="text-[10px] text-white/30">Internal only. It&apos;s on the sticker inside the driver&apos;s door.</p>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Tire size (rear)</label>
              <input
                type="text" maxLength={40} placeholder="Leave empty if same as front"
                value={formData.tire_size_rear || ''}
                onChange={e => setFormData({...formData, tire_size_rear: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              />
              <p className="text-[10px] text-white/30">Only for cars with a different size in the back.</p>
            </div>
            </>
            )}

            <ExternalCarFields value={formData} onChange={(patch) => setFormData(prev => ({ ...prev, ...patch }))} />

            {/* Shown on the public car page. These used to be settable only via
                VIN decode, so most cars had them empty. */}
            <div className="md:col-span-2 pt-2">
              <div className="text-[10px] font-black text-white/35 uppercase tracking-[0.2em]">Public site details</div>
              <p className="text-[11px] text-white/35 mt-1">Shown to customers on this car&apos;s page. Empty fields are hidden.</p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Seats</label>
              <input
                type="number" min="1" max="20" inputMode="numeric" placeholder="e.g. 5"
                value={formData.seats ?? ''}
                onChange={e => setFormData({...formData, seats: e.target.value === '' ? null : Number(e.target.value)})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Transmission</label>
              <select
                value={formData.transmission || ''}
                onChange={e => setFormData({...formData, transmission: e.target.value || null})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              >
                <option value="" className="bg-[#0d0d0d]">Not set</option>
                <option value="Automatic" className="bg-[#0d0d0d]">Automatic</option>
                <option value="Manual" className="bg-[#0d0d0d]">Manual</option>
                {formData.transmission && !['Automatic', 'Manual'].includes(formData.transmission) && (
                  <option value={formData.transmission} className="bg-[#0d0d0d]">{formData.transmission}</option>
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Horsepower</label>
              <input
                type="text" placeholder="e.g. 276 HP"
                value={formData.hp || ''}
                onChange={e => setFormData({...formData, hp: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Features</label>
              <input
                type="text" placeholder="e.g. Apple CarPlay, Third row, Sunroof"
                value={featuresText}
                onChange={e => setFeaturesText(e.target.value)}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white"
              />
              <p className="text-[10px] text-white/30">Separate with commas</p>
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Description</label>
              <textarea
                rows={3} maxLength={1000}
                placeholder="A short description customers will read on the car page"
                value={formData.description || ''}
                onChange={e => setFormData({...formData, description: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white resize-y"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Turo Vehicle ID (for CSV import matching)</label>
              <input 
                type="text" placeholder="e.g. 12345678 (from Turo URL)"
                value={formData.turo_vehicle_id || ''} 
                onChange={e => setFormData({...formData, turo_vehicle_id: e.target.value})}
                className="w-full bg-white/5 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-white/20 text-white" 
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-white/10">
            <button 
              type="button" 
              onClick={onClose}
              className="bg-white/5 text-white/80 hover:bg-white/10 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={isPending}
              className="bg-white text-black hover:bg-white/90 px-6 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-50"
            >
              {isPending ? 'Saving...' : 'Save Vehicle'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  )
}
