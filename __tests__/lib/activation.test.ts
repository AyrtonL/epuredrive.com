import { needsNudge, needsReminder, type ActivationTenant } from '@/lib/tenant/activation'

const NOW = new Date('2026-12-20T15:30:00Z')
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString()

function tenant(p: Partial<ActivationTenant>): ActivationTenant {
  return {
    id: 't1', created_at: daysAgo(3), status: 'active', plan: 'free',
    activation_email_sent_at: null, activation_reminder_sent_at: null, ...p,
  }
}

describe('needsNudge', () => {
  it('nudges an account 2 to 14 days old with no car', () => {
    expect(needsNudge(tenant({ created_at: daysAgo(2) }), 0, NOW)).toBe(true)
    expect(needsNudge(tenant({ created_at: daysAgo(14) }), 0, NOW)).toBe(true)
  })
  it('waits until day 2', () => {
    expect(needsNudge(tenant({ created_at: daysAgo(1.5) }), 0, NOW)).toBe(false)
  })
  it('never emails accounts older than 14 days', () => {
    expect(needsNudge(tenant({ created_at: daysAgo(15) }), 0, NOW)).toBe(false)
  })
  it('skips accounts with a car, already nudged, inactive or deactivated', () => {
    expect(needsNudge(tenant({}), 1, NOW)).toBe(false)
    expect(needsNudge(tenant({ activation_email_sent_at: daysAgo(1) }), 0, NOW)).toBe(false)
    expect(needsNudge(tenant({ status: 'suspended' }), 0, NOW)).toBe(false)
    expect(needsNudge(tenant({ plan: 'deactivated' }), 0, NOW)).toBe(false)
  })
})

describe('needsReminder', () => {
  it('reminds once, 7+ days after the nudge, while still no car', () => {
    expect(needsReminder(tenant({ created_at: daysAgo(10), activation_email_sent_at: daysAgo(7) }), 0, NOW)).toBe(true)
    expect(needsReminder(tenant({ created_at: daysAgo(10), activation_email_sent_at: daysAgo(6) }), 0, NOW)).toBe(false)
  })
  it('never without a nudge, after a reminder, with a car, or past 30 days', () => {
    expect(needsReminder(tenant({ created_at: daysAgo(10) }), 0, NOW)).toBe(false)
    expect(needsReminder(tenant({ created_at: daysAgo(10), activation_email_sent_at: daysAgo(8), activation_reminder_sent_at: daysAgo(1) }), 0, NOW)).toBe(false)
    expect(needsReminder(tenant({ created_at: daysAgo(10), activation_email_sent_at: daysAgo(8) }), 2, NOW)).toBe(false)
    expect(needsReminder(tenant({ created_at: daysAgo(31), activation_email_sent_at: daysAgo(20) }), 0, NOW)).toBe(false)
  })
  it('a nudged account never qualifies for a second nudge', () => {
    const t = tenant({ created_at: daysAgo(10), activation_email_sent_at: daysAgo(8) })
    expect(needsNudge(t, 0, NOW)).toBe(false)
  })
})
