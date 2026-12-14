import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import BookingLookup from './BookingLookup'
import FleetBackLink from '@/components/sites/FleetBackLink'
import { getSiteBase } from '@/lib/utils/site-base'
import { getSiteLang } from '@/lib/i18n/site-server'
import { siteDict } from '@/lib/i18n/site'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: siteDict(await getSiteLang()).navMyBooking, robots: { index: false } }
}

export default async function MyBookingPage(props: Props) {
  const params = await props.params;
  const supabase = await createClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, brand_name, slug')
    .eq('slug', params.slug)
    .single()

  if (!tenant) notFound()
  const lang = await getSiteLang()
  const t = siteDict(lang)

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-24" data-light-adapt>
      <div className="w-full max-w-lg">
        <div className="mb-10">
          <FleetBackLink base={await getSiteBase(params.slug)} lang={lang} />
        </div>

        <div className="glass border border-white/10 rounded-[2.5rem] p-10 shadow-2xl">
          <div className="mb-8">
            <p className="text-[10px] font-black uppercase tracking-[.4em] text-primary/60 mb-3">{t.bookingLookup}</p>
            <h1 className="text-3xl font-outfit font-black text-white tracking-tight italic">
              {t.checkReservation}
            </h1>
            <p className="text-white/60 text-sm mt-3 leading-relaxed">
              {t.lookupIntro}
            </p>
          </div>

          <BookingLookup tenantId={tenant.id} slug={params.slug} />
        </div>
      </div>
    </main>
  )
}
