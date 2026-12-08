import { canAccessPath, isRestrictedPath } from '@/lib/navigation/role-access'

describe('canAccessPath', () => {
  it('lets admins and superusers open everything', () => {
    for (const role of ['admin', 'superuser']) {
      expect(canAccessPath(role, '/dashboard/finance/pnl')).toBe(true)
      expect(canAccessPath(role, '/dashboard/settings/roles')).toBe(true)
    }
  })

  it('keeps staff out of finance, clients, marketing and settings — including direct URLs', () => {
    expect(canAccessPath('staff', '/dashboard/finance/pnl')).toBe(false)
    expect(canAccessPath('staff', '/dashboard/clients/customers')).toBe(false)
    expect(canAccessPath('staff', '/dashboard/marketing')).toBe(false)
    expect(canAccessPath('staff', '/dashboard/settings')).toBe(false)
    expect(canAccessPath('staff', '/dashboard/settings/billing')).toBe(false)
    expect(canAccessPath('staff', '/dashboard/team')).toBe(false)
  })

  it('still lets staff run day-to-day operations', () => {
    for (const p of ['/dashboard', '/dashboard/calendar', '/dashboard/bookings', '/dashboard/fleet/12', '/dashboard/maintenance']) {
      expect(canAccessPath('staff', p)).toBe(true)
    }
  })

  it('keeps finance out of maintenance, integrations and team management', () => {
    expect(canAccessPath('finance', '/dashboard/maintenance')).toBe(false)
    expect(canAccessPath('finance', '/dashboard/integrations/turo')).toBe(false)
    expect(canAccessPath('finance', '/dashboard/settings/roles')).toBe(false)
    expect(canAccessPath('finance', '/dashboard/team')).toBe(false)
    expect(canAccessPath('finance', '/dashboard/finance/pnl')).toBe(true)
  })

  it('does not treat a sibling with a shared prefix as blocked', () => {
    expect(canAccessPath('staff', '/dashboard/financed')).toBe(true)
  })

  it('keeps full access for a profile whose role is not set yet (new owner)', () => {
    expect(canAccessPath(null, '/dashboard/finance/pnl')).toBe(true)
  })
})

describe('isRestrictedPath', () => {
  it('flags only paths some role may not open, so other requests skip the role lookup', () => {
    expect(isRestrictedPath('/dashboard/finance/roi')).toBe(true)
    expect(isRestrictedPath('/dashboard/calendar')).toBe(false)
    expect(isRestrictedPath('/dashboard')).toBe(false)
  })
})
