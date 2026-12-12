'use client'

import type { PickupLocation } from '@/lib/supabase/types'
import type { GeneralText } from '@/lib/i18n/settings-general'

interface Props {
  whatsappPhone: string
  contactEmail: string
  setContactEmail: (v: string) => void
  setWhatsappPhone: (v: string) => void
  businessHours: string
  setBusinessHours: (v: string) => void
  googleReviewUrl: string
  setGoogleReviewUrl: (v: string) => void
  metaPixelId: string
  setMetaPixelId: (v: string) => void
  locations: PickupLocation[]
  setLocations: (v: PickupLocation[] | ((prev: PickupLocation[]) => PickupLocation[])) => void
  t: GeneralText
}

const EMPTY_LOCATION: PickupLocation = { label: '', address: '', note: '', fee: 0, maps_query: '' }

const inputCls = 'w-full bg-white/5 border border-white/5 rounded-2xl py-3 px-4 text-sm focus:ring-1 focus:ring-white/20 text-white outline-none transition-all'
const labelCls = 'text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1'

export default function LocationsTab({
  whatsappPhone, setWhatsappPhone, contactEmail, setContactEmail, businessHours, setBusinessHours,
  googleReviewUrl, setGoogleReviewUrl,
  metaPixelId, setMetaPixelId,
  locations, setLocations, t,
}: Props) {

  function addLocation() {
    setLocations(prev => [...prev, { ...EMPTY_LOCATION }])
  }

  function updateLocation(index: number, field: keyof PickupLocation, value: string | number | boolean) {
    setLocations(prev => prev.map((loc, i) => i === index ? { ...loc, [field]: value } : loc))
  }

  function removeLocation(index: number) {
    setLocations(prev => prev.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-8">
      {/* Contact Info */}
      <div className="glass border border-white/10 rounded-3xl p-6 space-y-5">
        <h3 className="text-white font-bold text-sm uppercase tracking-widest opacity-50">{t.contactTitle}</h3>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-1">
            <label className={labelCls}>{t.phone}</label>
            <input type="tel" value={whatsappPhone} onChange={e => setWhatsappPhone(e.target.value)}
              placeholder={t.phonePlaceholder} className={inputCls} />
            <p className="text-[10px] text-white/20 pl-1">{t.phoneHint}</p>
          </div>
          <div className="space-y-1">
            <label className={labelCls}>{t.contactEmail}</label>
            <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)}
              placeholder="you@company.com" maxLength={254} className={inputCls} />
            <p className="text-[10px] text-white/20 pl-1">{t.contactEmailHint}</p>
          </div>
          <div className="space-y-1">
            <label className={labelCls}>{t.hours}</label>
            <input type="text" value={businessHours} onChange={e => setBusinessHours(e.target.value)}
              placeholder={t.hoursPlaceholder} className={inputCls} />
          </div>
          <div className="space-y-1 md:col-span-2">
            <label className={labelCls}>{t.reviewLink}</label>
            <input type="url" value={googleReviewUrl} onChange={e => setGoogleReviewUrl(e.target.value)}
              placeholder="e.g. https://g.page/r/XXXXXXXX/review" className={inputCls} />
            <p className="text-[10px] text-white/20 pl-1">{t.reviewHint}</p>
          </div>
          <div className="space-y-1 md:col-span-2">
            <label className={labelCls}>{t.pixel}</label>
            <input type="text" inputMode="numeric" value={metaPixelId} onChange={e => setMetaPixelId(e.target.value)}
              placeholder="e.g. 1234567890123456" className={inputCls} />
            <p className="text-[10px] text-white/20 pl-1">{t.pixelHint}</p>
          </div>
        </div>
      </div>

      {/* Pickup Locations */}
      <div className="glass border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-white font-bold text-sm uppercase tracking-widest opacity-50">{t.locationsTitle}</h3>
          <button type="button" onClick={addLocation}
            className="bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 text-xs font-bold px-4 py-2 rounded-xl transition-all flex items-center gap-2">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            {t.addLocation}
          </button>
        </div>

        {locations.length === 0 && (
          <p className="text-white/20 text-sm text-center py-8">
            {t.noLocations}
          </p>
        )}

        <div className="space-y-4">
          {locations.map((loc, i) => (
            <div key={i} className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4 relative group">
              <button type="button" onClick={() => removeLocation(i)} aria-label={t.removeLocation} title={t.removeLocation}
                className="absolute top-3 right-3 w-6 h-6 bg-red-500/20 text-red-400 rounded-full text-xs flex items-center justify-center md:opacity-0 md:group-hover:opacity-100 transition-opacity hover:bg-red-500/40">
                x
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className={labelCls}>{t.locLabel}</label>
                  <input type="text" value={loc.label} onChange={e => updateLocation(i, 'label', e.target.value)}
                    placeholder={t.locLabelPlaceholder} className={inputCls} />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>{t.locAddress}</label>
                  <input type="text" value={loc.address} onChange={e => updateLocation(i, 'address', e.target.value)}
                    placeholder={t.locAddressPlaceholder} className={inputCls} />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>{t.locFee}</label>
                  <input type="number" value={loc.fee} onChange={e => updateLocation(i, 'fee', Number(e.target.value))}
                    min={0} step={1} className={inputCls} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className={labelCls}>{t.locNote}</label>
                  <input type="text" value={loc.note} onChange={e => updateLocation(i, 'note', e.target.value)}
                    placeholder={t.locNotePlaceholder} className={inputCls} />
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>{t.locMaps}</label>
                  <input type="text" value={loc.maps_query} onChange={e => updateLocation(i, 'maps_query', e.target.value)}
                    placeholder={t.locMapsPlaceholder} className={inputCls} />
                </div>
              </div>

              <label className="flex items-center gap-3 text-sm text-white/70 cursor-pointer select-none">
                <input type="checkbox" checked={!!loc.delivery_to_customer}
                  onChange={e => updateLocation(i, 'delivery_to_customer', e.target.checked)}
                  className="w-4 h-4 accent-white" />
                {t.locDelivery}
              </label>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
