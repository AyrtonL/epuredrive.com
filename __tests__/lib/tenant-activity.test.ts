import { shouldPing, shouldRecordActivity, lastActiveLabel, countActiveSince, ACTIVITY_PING_GAP_MS } from '@/lib/tenant/activity'

const NOW = new Date('2026-12-14T15:00:00Z')
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString()
const MIN = 60_000
const DAY = 86_400_000

describe('shouldPing', () => {
  it('pings when this browser never pinged', () => {
    expect(shouldPing(0, NOW.getTime())).toBe(true)
    expect(shouldPing(NaN, NOW.getTime())).toBe(true)
  })
  it('waits 10 minutes between pings', () => {
    expect(shouldPing(NOW.getTime() - 9 * MIN, NOW.getTime())).toBe(false)
    expect(shouldPing(NOW.getTime() - ACTIVITY_PING_GAP_MS, NOW.getTime())).toBe(true)
  })
  it('does not get stuck on a stored time in the future', () => {
    expect(shouldPing(NOW.getTime() + DAY, NOW.getTime())).toBe(true)
  })
})

describe('shouldRecordActivity', () => {
  it('records team members of a company', () => {
    expect(shouldRecordActivity('admin', 't1')).toBe(true)
    expect(shouldRecordActivity('staff', 't1')).toBe(true)
    expect(shouldRecordActivity(null, 't1')).toBe(true)
  })
  it('never records the platform superuser or users without a company', () => {
    expect(shouldRecordActivity('superuser', 't1')).toBe(false)
    expect(shouldRecordActivity('admin', null)).toBe(false)
  })
})

describe('lastActiveLabel', () => {
  it('reads naturally', () => {
    expect(lastActiveLabel(null, NOW)).toBe('Never')
    expect(lastActiveLabel(ago(20 * 1000), NOW)).toBe('Just now')
    expect(lastActiveLabel(ago(25 * MIN), NOW)).toBe('25 min ago')
    expect(lastActiveLabel(ago(3 * 60 * MIN), NOW)).toBe('3 hrs ago')
    expect(lastActiveLabel(ago(30 * 60 * MIN), NOW)).toBe('Yesterday')
    expect(lastActiveLabel(ago(5 * DAY), NOW)).toBe('5 days ago')
  })
})

describe('countActiveSince', () => {
  it('counts tenants seen inside the window', () => {
    expect(countActiveSince([ago(DAY), ago(6 * DAY), ago(8 * DAY), null, 'bad'], 7, NOW)).toBe(2)
  })
})
