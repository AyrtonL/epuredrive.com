'use client'
import { modelWithoutMake } from '@/lib/utils/car-display-name'
import { useState, useMemo, useEffect } from 'react'
import Image from 'next/image'
import type { Car, PickupLocation } from '@/lib/supabase/types'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { rentalDays } from '@/lib/booking/dates'
import { useSiteLang } from './SiteLang'
import { categoryLabel, siteLocale } from '@/lib/i18n/site'

interface Props {
  cars: Car[]
  /** Site path prefix from getSiteBase(): '' on a tenant host, '/sites/[slug]' otherwise */
  base: string
  tenantId: string
  pickupLocations?: PickupLocation[]
  whatsappPhone?: string | null
}

const normCategory = (c: string | null | undefined): string => (c ?? '').trim().toLowerCase()

function resolveImageUrl(url: string | null): string {
  if (!url) return '/assets/images/placeholder.jpg'
  if (url.startsWith('http')) return url
  return `/${url}`
}

export default function FleetGrid({ cars, base }: Props) {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [tripDays, setTripDays] = useState(0)
  const { lang, t } = useSiteLang()

  useEffect(() => {
    // Forward date/time/location params to car detail links
    const params = new URLSearchParams(window.location.search)
    const forward = new URLSearchParams()
    for (const key of ['pickup', 'return', 'pickTime', 'retTime', 'location']) {
      const val = params.get(key)
      if (val) forward.set(key, val)
    }
    const qs = forward.toString()
    if (qs) setSearchQuery(`?${qs}`)
    setTripDays(rentalDays(params.get('pickup') ?? '', params.get('return') ?? ''))
  }, [])

  const categories = useMemo(() => {
    // Case/whitespace-insensitive: "SUV" and "Suv " used to show as two chips.
    const seen = new Map<string, string>()
    for (const car of cars) {
      const key = normCategory(car.category)
      if (key && !seen.has(key)) seen.set(key, car.category!.trim())
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b))
  }, [cars])

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return cars.filter((car) => {
      const matchesSearch =
        !q ||
        car.make.toLowerCase().includes(q) ||
        car.model.toLowerCase().includes(q) ||
        (car.model_full?.toLowerCase().includes(q) ?? false)
      const matchesCategory = !activeCategory || normCategory(car.category) === normCategory(activeCategory)
      return matchesSearch && matchesCategory
    })
  }, [cars, search, activeCategory])

  // With a handful of cars a search box and a single chip only push the cars down.
  const showSearch = cars.length >= 6
  const showChips = categories.length >= 2

  return (
    <section id="cars" className="max-w-7xl mx-auto px-6 pb-32">
      {/* Search + category filters */}
      {(showSearch || showChips) && (
      <div className="flex flex-col md:flex-row gap-4 mb-10 items-center justify-between md:sticky md:top-24 z-[90] py-4 px-6 bg-[#040404]/80 backdrop-blur-xl rounded-[2rem] border border-white/5 shadow-2xl">
        {showSearch && (
        <div className="relative flex-1 w-full">
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="search"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/5 rounded-2xl pl-11 pr-4 py-3.5 text-sm text-white placeholder-white/40 focus:outline-none focus:ring-1 focus:ring-white/10 transition-all font-outfit"
          />
        </div>
        )}

        {showChips && (
          <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
            <button
              onClick={() => setActiveCategory(null)}
              className={`px-5 py-3 rounded-2xl text-[11px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${
                activeCategory === null
                  ? 'bg-white text-black border-white shadow-lg'
                  : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.allModels}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat === activeCategory ? null : cat)}
                className={`px-5 py-3 rounded-2xl text-[11px] font-bold uppercase tracking-wider whitespace-nowrap transition-all border ${
                  activeCategory === cat
                    ? 'bg-white text-black border-white shadow-lg'
                    : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                {categoryLabel(cat)}
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Results count */}
      {filtered.length > 0 && (
        <p className="text-xs font-semibold text-white/50 mb-6">
          {t.vehicleCount(filtered.length)}
        </p>
      )}

      {/* Card Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-40 space-y-6">
          <div className="w-20 h-20 bg-white/5 rounded-[2.5rem] flex items-center justify-center border border-white/5">
            <svg className="w-8 h-8 text-white/10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </div>
          <div className="text-center">
            <p className="text-white/20 text-lg font-outfit font-black uppercase tracking-widest italic">{t.noMatchFound}</p>
            <button
              onClick={() => { setSearch(''); setActiveCategory(null) }}
              className="text-[10px] font-black uppercase tracking-widest text-primary hover:text-white mt-4 border-b border-primary/20 pb-0.5 transition-all"
            >
              {t.resetFilters}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((car, i) => (
            <a
              key={car.id}
              href={`${base}/${car.id}${searchQuery}`}
              className="group relative rounded-[2rem] overflow-hidden border border-white/5 hover:border-white/15 transition-all duration-500 bg-white/[0.02] hover:bg-white/[0.04]"
              style={{ animation: `fadeInCard 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards ${i * 0.05}s`, opacity: 0 }}
            >
              {/* Image */}
              <div className="aspect-[16/10] overflow-hidden relative">
                <Image
                  src={resolveImageUrl(car.image_url)}
                  alt={`${car.year ? `${car.year} ` : ''}${carDisplayName(car)}`}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="fleet-card-overlay absolute inset-0 bg-gradient-to-t from-[#040404] via-[#040404]/20 to-transparent opacity-90" />
              </div>

              {/* Badge */}
              {(car.badge || car.category) && (
                <div className="absolute top-4 left-4 px-3 py-1 bg-white/90 text-black text-[10px] font-black uppercase tracking-[.15em] rounded-full">
                  {car.badge || categoryLabel(car.category)}
                </div>
              )}

              {/* Info */}
              <div className="absolute bottom-0 left-0 right-0 p-5">
                <div className="text-[10px] font-black uppercase tracking-[.25em] text-white/60 mb-0.5">{car.make}</div>
                <h3 className="font-outfit font-black text-lg text-white tracking-tight leading-tight mb-3">
                  {modelWithoutMake(car.make, car.model_full || car.model)}
                </h3>
                <div className="flex items-center justify-between">
                  {car.daily_rate ? (
                    tripDays > 0 ? (
                      <div>
                        <div className="flex items-baseline gap-1">
                          <span className="font-outfit font-black text-xl text-white tracking-tight">
                            ${(Number(car.daily_rate) * tripDays).toLocaleString(siteLocale(lang))}
                          </span>
                          <span className="text-[11px] font-semibold text-white/60">{t.totalForDays(tripDays)}</span>
                        </div>
                        <div className="text-[11px] text-white/50">{t.perDayBeforeExtras(`$${Number(car.daily_rate)}`)}</div>
                      </div>
                    ) : (
                      <div className="flex items-baseline gap-1">
                        <span className="font-outfit font-black text-xl text-white tracking-tight">${Number(car.daily_rate)}</span>
                        <span className="text-[11px] font-semibold text-white/60">{t.extraPerDay}</span>
                      </div>
                    )
                  ) : (
                    <span className="text-xs text-white/60 font-semibold">{t.contactForPricing}</span>
                  )}
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-white group-hover:text-black text-white/40 transition-all duration-300">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </div>
                </div>
              </div>
            </a>
          ))}
        </div>
      )}

      <style jsx global>{`
        @keyframes fadeInCard {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </section>
  )
}
