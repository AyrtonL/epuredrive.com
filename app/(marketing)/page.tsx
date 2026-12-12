// app/(marketing)/page.tsx
import type { Metadata } from 'next'
import ContactSection from '@/components/marketing/ContactSection'
import TrackedCTA from '@/components/marketing/TrackedCTA'
import TrustBar from '@/components/marketing/TrustBar'
import HowItWorks from '@/components/marketing/HowItWorks'
import FAQ from '@/components/marketing/FAQ'
import DemoVideo from '@/components/marketing/DemoVideo'
import InteractiveTour from '@/components/marketing/InteractiveTour'
import HomeHero from '@/components/marketing/home/HomeHero'
import LogoStrip from '@/components/marketing/home/LogoStrip'
import TuroCalculator from '@/components/marketing/home/TuroCalculator'
import FeatureGrid from '@/components/marketing/home/FeatureGrid'
import FounderNote from '@/components/marketing/home/FounderNote'
import ProductCards from '@/components/marketing/home/ProductCards'
import BookingsMix from '@/components/marketing/home/BookingsMix'
import PlansStrip from '@/components/marketing/home/PlansStrip'
import RenterProtection from '@/components/marketing/RenterProtection'
import JsonLd from '@/components/JsonLd'
import {
  buildOrganizationSchema,
  buildWebSiteSchema,
  buildSoftwareApplicationSchema,
  buildPricingPlanSchema,
  buildVideoObjectSchema,
} from '@/lib/utils/jsonld'
import { isFreeLaunchMode } from '@/lib/plan/effective-plan'

const PRICING_PLANS = [
  {
    name: 'Starter',
    price: 0,
    billingPeriod: 'month' as const,
    description:
      'Free forever plan — up to 5 vehicles, branded booking site on a {slug}.epuredrive.com subdomain, live availability calendar, online payments via Stripe and Square, QuickBooks sync, and full booking management.',
    features: ['Up to 5 vehicles', 'Branded fleet page', 'Online payments', 'QuickBooks sync', 'Booking management'],
    url: 'https://epuredrive.com/sign-up',
  },
  {
    name: 'Pro',
    price: 19,
    billingPeriod: 'month' as const,
    description:
      'Up to 25 vehicles, full brand customization, a custom domain, tax management, and unlimited team members.',
    features: ['Up to 25 vehicles', 'Custom domain', 'Tax reports', 'Driver’s license verification', 'Security deposit held on card'],
    url: 'https://epuredrive.com/sign-up?plan=pro',
  },
  {
    name: 'Max',
    price: 39,
    billingPeriod: 'month' as const,
    description:
      'Up to 60 vehicles, no platform fee on online payments, API access, and priority support.',
    features: ['Up to 60 vehicles', 'API access', 'Priority support'],
    url: 'https://epuredrive.com/sign-up?plan=max',
  },
]

const SEO_TITLE = 'Rental Car Software — Booking Site in Minutes | éPure Drive'
const SEO_DESCRIPTION =
  'Fleet management software for car rental operators: a branded booking site, online payments and one dashboard. Free forever plan, no credit card.'
const OG_IMAGE = 'https://epuredrive.com/og-image.jpg'

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESCRIPTION,
  alternates: {
    canonical: 'https://epuredrive.com',
    languages: {
      en: 'https://epuredrive.com',
      es: 'https://epuredrive.com/es',
      'x-default': 'https://epuredrive.com',
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://epuredrive.com',
    siteName: 'éPure Drive',
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'éPure Drive — Rental Car Software',
        type: 'image/jpeg',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    images: [OG_IMAGE],
  },
}

const DEMO_VIDEO_URL = process.env.NEXT_PUBLIC_DEMO_VIDEO_URL

export default function HomePage() {
  const showPricing = !isFreeLaunchMode()
  return (
    <>
      {/* ─────────────────── Hero ─────────────────── */}
      <HomeHero />

      {/* ─────────────────── Integrations ─────────────────── */}
      <LogoStrip />

      {/* ─────────────────── Trust bar ─────────────────── */}
      <TrustBar />

      {/* ─────────────────── Why book direct (Turo vs direct) ─────────────────── */}
      <TuroCalculator />

      {/* ─────────────────── Features ─────────────────── */}
      {/* ─────────────────── Turo + direct in one list ─────────────────── */}
      <BookingsMix />

      {/* ─────────────────── Four product screens ─────────────────── */}
      <ProductCards />

      <FeatureGrid />

      {/* ─────────────────── How it works ─────────────────── */}
      <HowItWorks />

      {/* ─────────────────── Renter protection ─────────────────── */}
      <RenterProtection showPlan={showPricing} />

      {/* ─────────────────── Interactive tour (#tour) ─────────────────── */}
      <InteractiveTour />

      {/* ─────────────────── Demo video (only if configured) ─────────────────── */}
      {DEMO_VIDEO_URL && <DemoVideo videoUrl={DEMO_VIDEO_URL} />}

      {/* ─────────────────── Founder / why éPure ─────────────────── */}
      <FounderNote />

      {/* ─────────────────── Plans by fleet size (free launch only) ─────────────────── */}
      {!showPricing && <PlansStrip />}

      {/* ─────────────────── Pricing (hidden during free launch) ─────────────────── */}
      {showPricing && <section className="relative py-32 bg-black" id="pricing">
        <div className="section-divider absolute top-0 left-0 right-0" />
        <div className="absolute inset-0 bg-dot-pattern opacity-15 pointer-events-none" />

        <div className="max-w-6xl mx-auto px-6 relative z-10">
          <div className="text-center mb-20 animate-fade-in">
            <div className="inline-flex items-center gap-2 bg-white/[0.05] border border-white/[0.09] rounded-full px-4 py-1.5 mb-5">
              <span className="text-[11px] font-bold tracking-[0.25em] text-charcoal uppercase">Pricing</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-5 tracking-tight">
              Simple pricing
            </h2>
            <p className="text-lg text-charcoal font-light">
              Start free. Every new account gets 30 days of every feature.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch max-w-5xl mx-auto">
            {/* ── Starter ── */}
            <div className="glass rounded-2xl p-8 text-left relative overflow-hidden group hover:border-white/15 transition-all duration-500 flex flex-col">
              <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-white/10 to-transparent" />
              <div className="text-[11px] font-bold text-charcoal uppercase tracking-widest mb-6">
                Starter
              </div>
              <div className="flex items-baseline gap-1 mb-1">
                <span className="text-5xl font-extrabold text-white tracking-tight">$0</span>
              </div>
              <div className="text-charcoal text-sm mb-1">forever</div>
              <div className="text-charcoal/60 text-[11px] mb-8">No transaction fee on online payments</div>

              <ul className="space-y-3 text-sm text-grey mb-10 font-light flex-1">
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> 1 branded fleet page
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Up to 5 vehicles
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> {'{slug}'}.epuredrive.com
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Live availability calendar
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Booking management
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Online payments (Stripe + Square)
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> QuickBooks sync
                </li>
              </ul>

              <TrackedCTA
                href="/sign-up"
                location="pricing-starter"
                className="block text-center bg-white text-black font-semibold px-6 py-3.5 rounded-xl text-sm hover:bg-white/90 transition-colors mt-auto"
              >
                Launch your business
              </TrackedCTA>
            </div>

            {/* ── Pro ── */}
            <div className="rounded-2xl p-8 text-left relative overflow-hidden group transition-all duration-500 flex flex-col bg-glass-gradient backdrop-blur-xl border-2 border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.36),0_0_60px_rgba(255,255,255,0.03)]">
              <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-white/40 to-white/5" />
              <div className="absolute top-5 right-5 bg-white text-black text-[10px] font-bold px-3 py-1.5 rounded-full tracking-widest uppercase">
                Most Popular
              </div>

              <div className="text-[11px] font-bold text-white uppercase tracking-widest mb-6 flex items-center gap-2">
                Pro <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              </div>
              <div className="flex items-baseline gap-1 mb-1">
                <span className="text-5xl font-extrabold text-white tracking-tight">$19</span>
              </div>
              <div className="text-charcoal text-sm mb-1">/ month</div>
              <div className="text-charcoal/60 text-[11px] mb-8">No transaction fee on online payments</div>

              <ul className="space-y-3 text-sm text-grey mb-10 font-light flex-1">
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Everything in Starter
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Up to 25 vehicles
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Full brand customization
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Custom domain
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Tax management & reports
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Unlimited team members
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Driver’s license verification
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-silver" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Security deposit held on card
                </li>
              </ul>

              <TrackedCTA
                href="/sign-up"
                location="pricing-pro"
                className="block text-center bg-white text-black font-semibold px-6 py-3.5 rounded-xl text-sm hover:bg-white/90 transition-colors mt-auto"
              >
                Get started
              </TrackedCTA>
            </div>

            {/* ── Max ── */}
            <div className="glass rounded-2xl p-8 text-left relative overflow-hidden group transition-all duration-500 flex flex-col border border-amber-500/20 hover:border-amber-500/35">
              <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-amber-500/40 to-transparent" />

              <div className="text-[11px] font-bold text-amber-400/80 uppercase tracking-widest mb-6">
                Max
              </div>
              <div className="flex items-baseline gap-1 mb-1">
                <span className="text-5xl font-extrabold text-white tracking-tight">$39</span>
              </div>
              <div className="text-charcoal text-sm mb-1">/ month + taxes</div>
              <div className="text-amber-400/40 text-[11px] mb-8">No transaction fee on online payments</div>

              <ul className="space-y-3 text-sm text-grey mb-10 font-light flex-1">
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-amber-500/[0.10] border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-amber-400/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Everything in Pro
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-amber-500/[0.10] border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-amber-400/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Up to 60 vehicles
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-amber-500/[0.10] border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-amber-400/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> Unlimited team members
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full bg-amber-500/[0.10] border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-amber-400/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </span> API access & priority support
                </li>
              </ul>

              <TrackedCTA
                href="/sign-up"
                location="pricing-max"
                className="block text-center bg-amber-500/10 text-amber-300 font-semibold px-6 py-3.5 rounded-xl text-sm hover:bg-amber-500/20 hover:text-amber-200 transition-colors border border-amber-500/20 mt-auto"
              >
                Get started
              </TrackedCTA>
            </div>
          </div>

          {/* Enterprise / multi-location line */}
          <p className="text-center text-sm text-charcoal mt-12 font-light">
            Running multiple locations, need unlimited vehicles or live renter insurance verification?{' '}
            <a
              href="mailto:info@epuredrive.com?subject=Enterprise%20Inquiry"
              className="text-white font-medium underline underline-offset-4 hover:text-white/80"
            >
              Talk to us →
            </a>
          </p>
        </div>
      </section>}

      {/* ─────────────────── FAQ ─────────────────── */}
      <FAQ schema={false} />

      {/* ─────────────────── Final CTA ─────────────────── */}
      <section className="relative py-32 bg-black overflow-hidden">
        <div className="section-divider absolute top-0 left-0 right-0" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[700px] h-[400px] rounded-full bg-white/[0.03] blur-[80px]" />
        </div>

        <div className="max-w-3xl mx-auto px-6 text-center relative z-10">
          <div className="relative rounded-3xl p-px bg-gradient-to-b from-white/[0.14] via-white/[0.06] to-white/[0.02]">
            <div className="rounded-3xl bg-gradient-to-b from-white/[0.05] to-transparent px-8 py-16 md:px-16">
              <span className="inline-flex items-center gap-2 bg-white/[0.06] border border-white/[0.10] rounded-full px-4 py-1.5 mb-8">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[11px] font-bold tracking-[0.25em] text-grey uppercase">Ready to launch</span>
              </span>
              <h2 className="text-3xl md:text-5xl font-bold text-white mb-6 tracking-tight">
                Give your renters a direct way<br />to book you.
              </h2>
              <p className="text-silver mb-10 text-lg max-w-lg mx-auto">
                Your own booking site, online payments and e-signed agreements,
                with no commission on any booking. Set up in minutes, no credit
                card required.
              </p>
              <TrackedCTA
                href="/sign-up"
                location="bottom-cta"
                className="inline-block bg-white text-black font-semibold px-12 py-4 rounded-xl text-base hover:bg-white/90 active:scale-[0.97] transition-all cta-glow"
              >
                Start for free
              </TrackedCTA>
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-7">
                {['No credit card required', 'Cancel anytime', 'Free forever to start'].map((t) => (
                  <span key={t} className="flex items-center gap-1.5 text-[13px] text-silver">
                    <svg className="w-3 h-3 text-white/20 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────── Contact ─────────────────── */}
      <ContactSection />

      <JsonLd schema={buildOrganizationSchema()} />
      <JsonLd schema={buildWebSiteSchema()} />
      <JsonLd schema={buildSoftwareApplicationSchema()} />
      {showPricing && PRICING_PLANS.map((plan) => (
        <JsonLd key={plan.name} schema={buildPricingPlanSchema(plan)} />
      ))}
      {DEMO_VIDEO_URL && (
        <JsonLd
          schema={buildVideoObjectSchema({
            name: 'éPure Drive — 2-minute product demo',
            description:
              'See how to launch a branded rental car booking site, accept online payments, and manage your fleet from one dashboard in 2 minutes.',
            thumbnailUrl: 'https://epuredrive.com/og-image.jpg',
            uploadDate: '2026-04-20',
            embedUrl: DEMO_VIDEO_URL,
            duration: 'PT2M',
          })}
        />
      )}
    </>
  )
}
