'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { isFeedbackSource, isSetupReason, verifySetupFeedbackToken } from '@/lib/tenant/onboarding'

/** Most answers kept per account, so a leaked link can't flood the table. */
const MAX_ANSWERS_PER_TENANT = 10

export async function submitSetupFeedback(params: {
  token: string
  reason: string
  source: string
  comment: string
}): Promise<{ error: string | null }> {
  const tenantId = verifySetupFeedbackToken(params.token)
  if (!tenantId) return { error: 'This link is not valid anymore. You can reply to the email instead.' }
  if (!isSetupReason(params.reason)) return { error: 'Please pick one of the answers.' }
  const source = isFeedbackSource(params.source) ? params.source : 'nudge'
  const comment = params.comment.trim().slice(0, 2000)

  const supabase = createAdminClient()
  const { count, error: countError } = await supabase
    .from('onboarding_feedback')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
  if (countError) return { error: 'Could not save your answer. Please try again.' }
  if ((count ?? 0) >= MAX_ANSWERS_PER_TENANT) return { error: null }

  const { error } = await supabase.from('onboarding_feedback').insert({
    tenant_id: tenantId,
    reason: params.reason,
    source,
    comment: comment.length > 0 ? comment : null,
  })
  if (error) {
    console.error('[setup-feedback] insert failed:', error.message)
    return { error: 'Could not save your answer. Please try again.' }
  }
  return { error: null }
}
