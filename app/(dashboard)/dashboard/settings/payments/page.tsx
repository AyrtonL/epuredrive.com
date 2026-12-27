import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { isFeatureEnabled } from '@/lib/supabase/feature-flags'
import PageHeader from '@/components/dashboard/PageHeader'
import { getConnectAccountStatus, getRecentPayments } from './actions'
import ConnectButton from './ConnectButton'
import StripeDisconnectButton from './StripeDisconnectButton'
import SquareConnectButton from './SquareConnectButton'
import PaymentProcessorToggle from './PaymentProcessorToggle'
import RentalFeesForm from './RentalFeesForm'
import RenterProtectionForm from './RenterProtectionForm'
import BonzahForm from './BonzahForm'
import { BONZAH_DEFAULT_URL, bonzahAvailable, loadBonzahSettings } from '@/lib/insurance/bonzah'
import { canUseRenterProtection } from '@/lib/stripe/renter-protection'
import RecentPayments from './RecentPayments'

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ connected?: string; square_connected?: string; error?: string }> }) {
  const { supabase, tenantId } = await requireTenantId()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('fuel_charge_per_level, plan, complimentary_access, trial_started_at, square_merchant_id, square_location_id, payment_processor, stripe_account_id, require_id_verification, deposit_hold_amount')
    .eq('id', tenantId)
    .single()
  const bonzah = await loadBonzahSettings(supabase, tenantId)

  const params = await searchParams
  const status = await getConnectAccountStatus()
  const payments = status.chargesEnabled ? await getRecentPayments() : []
  const justConnected = params.connected === 'true'
  const squareEnabled = await isFeatureEnabled(tenantId, 'square_payments')

  return (
    <div className="max-w-4xl mx-auto space-y-10 animate-fade-in pb-32">
      <PageHeader title="Payments & Invoices" description="Manage payment processing, Stripe integration, and payout settings." />

      {params.error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-5 py-4 rounded-2xl flex items-center gap-3">
          <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          Square connection failed: {params.error.replace(/_/g, ' ')}
        </div>
      )}

      {justConnected && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm px-5 py-4 rounded-2xl flex items-center gap-3">
          <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Stripe account connected successfully. You can now accept online payments.
        </div>
      )}

      {squareEnabled && params.square_connected === 'true' && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm px-5 py-4 rounded-2xl flex items-center gap-3">
          <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Square account connected successfully.
        </div>
      )}

      {/* Stripe Connect */}
      <div className="glass border border-white/10 rounded-3xl p-8 lg:p-10 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-blue-500/10 transition-all duration-700" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-white font-bold text-base">Stripe Integration</h3>
              <p className="text-[10px] text-white/30 uppercase tracking-widest font-bold">Payments & Payouts</p>
            </div>
          </div>

          <div className="bg-white/5 border border-white/5 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#635BFF]/10 flex items-center justify-center text-[#635BFF]">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M13.911 8.021l-3.327.702.433 2.039 3.327-.702-.433-2.039zm3.876-1.579l-3.328.702.433 2.039 3.327-.702-.432-2.039zm-7.753 3.158l-3.328.702.433 2.039 3.327-.702-.433-2.039zm12.966-2.737c0-2.039-1.652-3.691-3.691-3.691H4.691C2.652 3.174 1 4.826 1 6.865v10.27c0 2.039 1.652 3.691 3.691 3.691h14.618c2.039 0 3.691-1.652 3.691-3.691V6.865zm-2.039 10.27c0 .913-.739 1.652-1.652 1.652H4.691c-.913 0-1.652-.739-1.652-1.652V6.865c0-.913.739-1.652 1.652-1.652h14.618c.913 0 1.652.739 1.652 1.652v10.27z"/></svg>
              </div>
              <div>
                <div className="text-white font-bold text-sm">Stripe Connect</div>
                {status.connected && status.chargesEnabled ? (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span className="text-xs text-emerald-400 font-medium">Connected — accepting payments</span>
                  </div>
                ) : status.connected && !status.detailsSubmitted ? (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    <span className="text-xs text-amber-400 font-medium">Onboarding incomplete — finish setup</span>
                  </div>
                ) : (
                  <div className="text-xs text-white/40">Accept online payments and automate payouts.</div>
                )}
              </div>
            </div>

            {status.connected && status.chargesEnabled ? (
              <StripeDisconnectButton />
            ) : (
              <ConnectButton />
            )}
          </div>

          <div className="mt-8 pt-8 border-t border-white/5 space-y-4">
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest px-2">
              <span className="text-white/30">Currency</span>
              <span className="text-white">USD (United States Dollar)</span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest px-2">
              <span className="text-white/30">Charges Enabled</span>
              <span className={status.chargesEnabled ? 'text-emerald-400' : 'text-white/60 italic'}>
                {status.chargesEnabled ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest px-2">
              <span className="text-white/30">Payouts Enabled</span>
              <span className={status.payoutsEnabled ? 'text-emerald-400' : 'text-white/60 italic'}>
                {status.payoutsEnabled ? 'Yes' : 'No'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Square Integration */}
      {squareEnabled && <div className="glass border border-white/10 rounded-3xl p-8 lg:p-10 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-emerald-500/10 transition-all duration-700" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 rounded-xl bg-white/5 text-white">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M4.5 2A2.5 2.5 0 0 0 2 4.5v15A2.5 2.5 0 0 0 4.5 22h15a2.5 2.5 0 0 0 2.5-2.5v-15A2.5 2.5 0 0 0 19.5 2h-15Zm3 6h9a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
              </svg>
            </div>
            <div>
              <h3 className="text-white font-bold text-base">Square Integration</h3>
              <p className="text-[10px] text-white/30 uppercase tracking-widest font-bold">In-Person & Online Payments</p>
            </div>
          </div>

          <div className="bg-white/5 border border-white/5 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-white">
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4.5 2A2.5 2.5 0 0 0 2 4.5v15A2.5 2.5 0 0 0 4.5 22h15a2.5 2.5 0 0 0 2.5-2.5v-15A2.5 2.5 0 0 0 19.5 2h-15Zm3 6h9a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
                </svg>
              </div>
              <div>
                <div className="text-white font-bold text-sm">Square Connect</div>
                {tenant?.square_merchant_id ? (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span className="text-xs text-emerald-400 font-medium">Connected — accepting payments</span>
                  </div>
                ) : (
                  <div className="text-xs text-white/40">Accept in-person and online payments via Square.</div>
                )}
              </div>
            </div>

            <SquareConnectButton
              connected={!!tenant?.square_merchant_id}
              merchantId={tenant?.square_merchant_id ?? null}
              locationId={tenant?.square_location_id ?? null}
            />
          </div>
        </div>
      </div>}

      {/* Payment Processor Toggle */}
      {squareEnabled && status.chargesEnabled && tenant?.square_merchant_id && (
        <div className="glass border border-white/10 rounded-3xl p-8 lg:p-10">
          <PaymentProcessorToggle
            current={tenant?.payment_processor || 'stripe'}
            stripeConnected={status.chargesEnabled}
            squareConnected={!!tenant?.square_merchant_id}
          />
        </div>
      )}

      {/* Transaction Fee Info */}
      {status.chargesEnabled && (
        <div className="glass border border-white/[0.06] rounded-3xl p-8 lg:p-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-white font-bold text-base">Transaction Fee</h3>
              <p className="text-[10px] text-white/30 uppercase tracking-widest font-bold">Per Online Payment</p>
            </div>
          </div>

          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <p className="text-white font-bold text-2xl">0%</p>
            <p className="text-white/40 text-xs mt-0.5">No platform fee on any plan</p>
            <p className="text-white/30 text-[11px] mt-4 leading-relaxed">
              éPure Drive takes nothing from your online payments. Stripe&apos;s own processing fee (2.9% + $0.30) still applies.
              See our <a href="/terms#transaction-fees" className="text-violet-400 hover:text-violet-300 underline underline-offset-2">Terms of Service</a> for details.
            </p>
          </div>
        </div>
      )}

      {/* Recent Payments */}
      <RecentPayments payments={payments} chargesEnabled={status.chargesEnabled} />

      {/* Rental Fees */}
      <div className="glass border border-white/10 rounded-3xl p-8 lg:p-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-yellow-500/10 text-yellow-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="text-white font-bold text-base">Rental Fees</h3>
            <p className="text-[10px] text-white/30 uppercase tracking-widest font-bold">Fuel & Charges</p>
          </div>
        </div>
        <RentalFeesForm initialValue={tenant?.fuel_charge_per_level ?? null} />
      </div>

      {/* Renter Protection */}
      <div className="glass border border-white/10 rounded-3xl p-8 lg:p-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div>
            <h3 className="text-white font-bold text-base">Renter Protection</h3>
            <p className="text-[10px] text-white/30 uppercase tracking-widest font-bold">ID Check & Deposit Hold</p>
          </div>
        </div>
        <RenterProtectionForm
          requireIdVerification={tenant?.require_id_verification ?? false}
          depositHoldAmount={tenant?.deposit_hold_amount != null ? Number(tenant.deposit_hold_amount) : null}
          allowed={canUseRenterProtection(tenant)}
          stripeConnected={status.chargesEnabled}
        />
      </div>

      {/* Bonzah coverage (referral), only for pilot companies while it's tested */}
      {bonzahAvailable(tenantId) && (
      <div className="glass border border-white/10 rounded-3xl p-8 lg:p-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3l7 4v5c0 4.418-2.985 8.165-7 9-4.015-.835-7-4.582-7-9V7l7-4z" />
            </svg>
          </div>
          <div>
            <h3 className="text-white font-bold text-base">Bonzah Coverage</h3>
            <p className="text-[10px] text-white/30 uppercase tracking-widest font-bold">Optional rental insurance for renters</p>
          </div>
        </div>
        <BonzahForm enabled={bonzah.enabled} url={bonzah.url === BONZAH_DEFAULT_URL ? null : bonzah.url} />
      </div>
      )}
    </div>
  )
}
