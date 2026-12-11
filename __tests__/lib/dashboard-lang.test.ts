// __tests__/lib/dashboard-lang.test.ts
import { pickDashLang } from '@/lib/i18n/dashboard'

describe('pickDashLang', () => {
  it('follows the switch in the account menu first', () => {
    expect(pickDashLang('en', 'es-ES,es;q=0.9')).toBe('en')
    expect(pickDashLang('es', 'en-US,en;q=0.9')).toBe('es')
  })

  it('falls back to the browser language', () => {
    expect(pickDashLang(undefined, 'es-419,es;q=0.9,en;q=0.8')).toBe('es')
    expect(pickDashLang(null, 'en-US,en;q=0.9,es;q=0.8')).toBe('en')
  })

  it('defaults to English', () => {
    expect(pickDashLang(undefined, undefined)).toBe('en')
    expect(pickDashLang('fr', '')).toBe('en')
  })
})
