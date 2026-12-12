// lib/tenant/activation.ts
// Who gets the "add your first car" emails. Pure so it can be tested without a DB.

export const NUDGE_AFTER_DAYS = 2
/** Catch-up window: a missed cron run still reaches a signup, but old accounts are never emailed. */
export const NUDGE_UNTIL_DAYS = 14
export const REMINDER_AFTER_NUDGE_DAYS = 7
/** No reminder for accounts older than this, however late the first nudge went out. */
export const REMINDER_UNTIL_DAYS = 30

export interface ActivationTenant {
  id: string
  created_at: string
  status: string | null
  plan: string | null
  activation_email_sent_at: string | null
  activation_reminder_sent_at: string | null
}

const DAY_MS = 86_400_000

function ageDays(iso: string, now: Date): number {
  return (now.getTime() - new Date(iso).getTime()) / DAY_MS
}

function eligible(t: ActivationTenant, carCount: number): boolean {
  return t.status === 'active' && t.plan !== 'deactivated' && carCount === 0
}

/** First nudge: 2 to 14 days after signup, no car yet, never nudged. */
export function needsNudge(t: ActivationTenant, carCount: number, now: Date): boolean {
  if (!eligible(t, carCount) || t.activation_email_sent_at) return false
  const age = ageDays(t.created_at, now)
  return age >= NUDGE_AFTER_DAYS && age <= NUDGE_UNTIL_DAYS
}

/** One reminder: 7+ days after the nudge, still no car, account under 30 days old. */
export function needsReminder(t: ActivationTenant, carCount: number, now: Date): boolean {
  if (!eligible(t, carCount) || !t.activation_email_sent_at || t.activation_reminder_sent_at) return false
  if (ageDays(t.created_at, now) > REMINDER_UNTIL_DAYS) return false
  return ageDays(t.activation_email_sent_at, now) >= REMINDER_AFTER_NUDGE_DAYS
}
