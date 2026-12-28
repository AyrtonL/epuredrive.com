import type { Metadata } from 'next'
import { isSetupReason, verifySetupFeedbackToken } from '@/lib/tenant/onboarding'
import SetupFeedbackForm from './SetupFeedbackForm'

export const metadata: Metadata = {
  title: 'Quick question — éPure Drive',
  robots: { index: false, follow: false },
}

interface SearchParams {
  t?: string
  r?: string
  s?: string
}

/** Opened from the "What's holding you back?" links in the first-car emails. */
export default async function SetupFeedbackPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const token = typeof params.t === 'string' ? params.t : ''
  const valid = verifySetupFeedbackToken(token) !== null
  const initialReason = isSetupReason(params.r) ? params.r : ''
  const source = params.s === 'reminder' ? 'reminder' : 'nudge'

  return (
    <main className="min-h-screen bg-black pt-24 pb-24 px-6">
      <div className="max-w-xl mx-auto space-y-8">
        <div className="text-center">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3 tracking-tight">One quick question</h1>
          <p className="text-charcoal font-light">
            Your answer goes straight to the team building éPure Drive and helps us fix what gets in the way.
          </p>
        </div>
        {valid ? (
          <SetupFeedbackForm token={token} source={source} initialReason={initialReason} />
        ) : (
          <div className="glass border border-white/10 rounded-3xl p-8 text-center text-sm text-charcoal">
            This link isn&apos;t valid. You can reply to our email instead, and we will read it.
          </div>
        )}
      </div>
    </main>
  )
}
