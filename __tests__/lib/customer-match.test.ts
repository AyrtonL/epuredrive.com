import { pickCustomerMatch, phoneDigits, escapeIlike } from '@/lib/customers/match'

const old = { id: 'old', name: 'Maria Lopez', email: null, phone: '(305) 555-1234' }

describe('pickCustomerMatch', () => {
  it('matches by email, case-insensitive', () => {
    const c = { id: 'a', name: 'X', email: 'Maria@Mail.com', phone: null }
    expect(pickCustomerMatch([c], { name: 'Maria', email: ' maria@mail.com ', phone: null })?.id).toBe('a')
  })

  it('falls back to phone when no customer has the email (no duplicate for legacy rows)', () => {
    expect(
      pickCustomerMatch([old], { name: 'Maria Lopez', email: 'maria@mail.com', phone: '+1 305-555-1234' })?.id
    ).toBe('old')
  })

  it('falls back to name when email and phone are new and the row has no contact', () => {
    const bare = { id: 'bare', name: '  maria   LOPEZ ', email: null, phone: null }
    expect(pickCustomerMatch([bare], { name: 'Maria Lopez', email: 'm@x.co', phone: '3055550000' })?.id).toBe('bare')
  })

  it('prefers the email match over a phone match', () => {
    const byEmail = { id: 'e', name: 'A', email: 'a@x.co', phone: null }
    const byPhone = { id: 'p', name: 'A', email: null, phone: '3055551234' }
    expect(pickCustomerMatch([byPhone, byEmail], { name: 'A', email: 'a@x.co', phone: '3055551234' })?.id).toBe('e')
  })

  it('does not merge into a phone match that belongs to a different email', () => {
    const other = { id: 'o', name: 'Spouse', email: 'spouse@x.co', phone: '3055551234' }
    expect(pickCustomerMatch([other], { name: 'Maria', email: 'maria@x.co', phone: '3055551234' })).toBeNull()
  })

  it('does not merge a same-name stranger that has a different phone', () => {
    const stranger = { id: 's', name: 'Maria Lopez', email: null, phone: '7865550000' }
    expect(pickCustomerMatch([stranger], { name: 'Maria Lopez', email: null, phone: '3055551234' })).toBeNull()
  })

  it('returns null when nothing matches', () => {
    expect(pickCustomerMatch([], { name: 'New', email: 'n@x.co', phone: null })).toBeNull()
  })
})

describe('phoneDigits', () => {
  it('strips formatting and the US country code', () => {
    expect(phoneDigits('+1 (305) 555-1234')).toBe('3055551234')
    expect(phoneDigits('305.555.1234')).toBe('3055551234')
  })

  it('returns null for too-short input', () => {
    expect(phoneDigits('123')).toBeNull()
    expect(phoneDigits(null)).toBeNull()
  })
})

describe('escapeIlike', () => {
  it('escapes LIKE wildcards so emails with _ match literally', () => {
    expect(escapeIlike('a_b%c\\d')).toBe('a\\_b\\%c\\\\d')
  })
})
