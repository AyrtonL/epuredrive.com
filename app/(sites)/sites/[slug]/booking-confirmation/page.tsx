import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import type React from 'react'
import FleetBackLink from '@/components/sites/FleetBackLink'
import FleetBrowseLink from '@/components/sites/FleetBrowseLink'
import BookingPaidPixel from '@/components/sites/BookingPaidPixel'
import { getSiteBase } from '@/lib/utils/site-base'
import { getSiteLang } from '@/lib/i18n/site-server'
import { longSiteDate, siteDict } from '@/lib/i18n/site'
import { BONZAH_COPY, loadBonzahSettings } from '@/lib/insurance/bonzah'

interface Props {
  params: Promise<{ slug: string }>
  /** code: booking code of a pay-at-pickup request. paid=1: back from Stripe/Square. */
  searchParams: Promise<{ code?: string; car?: string; paid?: string; bonzah?: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: await getSiteLang() === 'es' ? 'Reserva' : 'Reservation', robots: { index: false } }
}

const BOOKING_CODE = /^E-[A-Z0-9]{4,10}$/

export default async function BookingConfirmationPage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const supabase = await createClient()
  const lang = await getSiteLang()
  const t = siteDict(lang)

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, brand_name, slug, whatsapp_phone, plan')
    .eq('slug', params.slug)
    .single()

  if (!tenant) notFound()

  const base = await getSiteBase(params.slug)
  const paid = searchParams.paid === '1'
  // The renter ticked Bonzah coverage: send them to Bonzah's site to buy it.
  const bonzah = searchParams.bonzah === '1' ? await loadBonzahSettings(supabase, tenant.id) : null
  const showBonzah = !!bonzah?.enabled
  const bz = BONZAH_COPY[lang === 'es' ? 'es' : 'en']
  const tenantName = (tenant.brand_name || tenant.name) as string
  const carName = searchParams.car ? decodeURIComponent(searchParams.car).slice(0, 120) : t.yourVehicle
  const code = (searchParams.code ?? '').trim().toUpperCase()

  // Reservations have no public read policy, so the summary used to never show.
  // Read it server-side by its random booking code (not the guessable numeric
  // id), scoped to this company, and show only trip details, no personal data.
  let reservation: {
    booking_code: string | null
    pickup_date: string | null
    return_date: string | null
    pickup_time: string | null
    return_time: string | null
    pickup_location: string | null
    total_amount: number | null
    tax_amount: number | null
    status: string | null
  } | null = null

  if (BOOKING_CODE.test(code)) {
    const { data } = await createAdminClient()
      .from('reservations')
      .select('booking_code, pickup_date, return_date, pickup_time, return_time, pickup_location, total_amount, tax_amount, status')
      .eq('booking_code', code)
      .eq('tenant_id', tenant.id)
      .maybeSingle()
    reservation = data
  }

  const ref = reservation?.booking_code ?? ''
  const cleanPhone = tenant.whatsapp_phone?.replace(/\D/g, '') ?? null
  const waMsg = cleanPhone
    ? encodeURIComponent(paid ? t.waFollowUpPaid(ref, carName) : t.waFollowUp(ref, carName))
    : null
  const whiteLabel = ['max', 'enterprise'].includes((tenant as { plan?: string | null }).plan ?? '')
  const when = (d: string, time: string | null) => `${longSiteDate(d, lang)}${time ? ' · ' + time : ''}`
  // total_amount is revenue before taxes; the renter paid both.
  const renterTotal = reservation?.total_amount != null
    ? Number(reservation.total_amount) + Number(reservation.tax_amount ?? 0)
    : null

  return (
    <main data-light-adapt className="min-h-screen flex flex-col items-center justify-center px-6 py-24">
      {paid && <BookingPaidPixel />}
      <div className="w-full max-w-lg">
        <div className="mb-10">
          <FleetBackLink base={base} lang={lang} />
        </div>

        <div className="glass border border-white/10 rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-64 h-64 bg-green-500/5 rounded-full blur-3xl pointer-events-none" />

          {/* Check icon */}
          <div className="w-20 h-20 rounded-[1.5rem] bg-green-500/10 border border-green-500/20 flex items-center justify-center mb-8 mx-auto relative z-10">
            <svg className="w-10 h-10 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <div className="text-center mb-8 relative z-10">
            <p className="text-[10px] font-black uppercase tracking-[.4em] text-green-500/80 mb-3">
              {paid ? t.paymentReceived : t.requestReceived}
            </p>
            <h1 className="text-3xl font-outfit font-black text-white tracking-tight italic mb-3">
              {t.allSet}
            </h1>
            <p className="text-white/60 text-sm leading-relaxed">
              {paid ? t.confirmPaid(carName, tenantName) : t.confirmRequest(carName, tenantName)}
            </p>
          </div>

          {/* Reservation details */}
          {reservation && (
            <div className="bg-white/5 border border-white/5 rounded-2xl p-6 mb-8 space-y-3 relative z-10">
              {reservation.booking_code && <DetailRow label={t.refLabel} value={reservation.booking_code} />}
              {reservation.pickup_date && <DetailRow label={t.pickup} value={when(reservation.pickup_date, reservation.pickup_time)} />}
              {reservation.return_date && <DetailRow label={t.return} value={when(reservation.return_date, reservation.return_time)} />}
              {reservation.pickup_location && <DetailRow label={t.location} value={reservation.pickup_location} />}
              {renterTotal != null && (
                <DetailRow label={t.estTotal} value={`$${renterTotal.toLocaleString(lang === 'es' ? 'es-US' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
              )}
              <div className="pt-2 border-t border-white/5">
                <DetailRow
                  label={t.status}
                  value={
                    <span className="text-yellow-500 font-black uppercase tracking-widest text-[10px]">
                      {t.statusNames[reservation.status ?? 'pending'] ?? reservation.status}
                    </span>
                  }
                />
              </div>
            </div>
          )}

          {showBonzah && (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-8 space-y-3 relative z-10">
              <p className="text-sm font-bold text-white">{bz.confirmTitle}</p>
              <p className="text-white/60 text-xs leading-relaxed">{bz.confirmBody}</p>
              <a
                href={bonzah?.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center w-full py-3.5 rounded-2xl bg-white text-black text-[10px] font-black uppercase tracking-widest hover:bg-white/90 transition-all"
              >
                {bz.confirmButton}
              </a>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-3 relative z-10">
            <a
              href={`${base}/my-booking`}
              className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-white/5 border border-white/5 text-white/60 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {t.viewMyBooking}
            </a>
            {cleanPhone && waMsg && (
              <a
                href={`https://wa.me/${cleanPhone}?text=${waMsg}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-3 w-full py-4 rounded-2xl border border-[#25D366]/20 bg-[#25D366]/5 text-[#1fa855] text-[10px] font-black uppercase tracking-widest hover:bg-[#25D366]/10 transition-all"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
                {t.followUpWhatsapp}
              </a>
            )}
            <FleetBrowseLink base={base} lang={lang} />
          </div>

          {!whiteLabel && (
            <p className="text-center text-[9px] font-bold uppercase tracking-[0.3em] text-white/25 mt-8 relative z-10">
              {t.poweredBy}
            </p>
          )}
        </div>
      </div>
    </main>
  )
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[10px] font-black uppercase tracking-widest text-white/40 shrink-0">{label}</span>
      <span className="text-[12px] font-semibold text-white text-right">{value}</span>
    </div>
  )
}
