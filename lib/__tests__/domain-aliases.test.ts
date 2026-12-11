import { missingAliases, tenantSubdomains } from '../netlify/domain-aliases'

describe('tenantSubdomains', () => {
  it('builds one host per routable slug, sorted and deduplicated', () => {
    expect(tenantSubdomains(['rento', 'nojoke-rentals-imports-1786474958', 'rento', null, undefined])).toEqual([
      'nojoke-rentals-imports-1786474958.epuredrive.com',
      'rento.epuredrive.com',
    ])
  })

  it('skips slugs the middleware cannot route and reserved names', () => {
    expect(tenantSubdomains(['car-rentals-', 'Upper', 'a', 'www', 'api', 'ok-1'])).toEqual(['ok-1.epuredrive.com'])
  })
})

describe('missingAliases', () => {
  it('returns only the hosts not registered yet, ignoring case', () => {
    expect(
      missingAliases(['Rento.epuredrive.com', 'sswrental.autos'], ['rento.epuredrive.com', 'cesar.epuredrive.com']),
    ).toEqual(['cesar.epuredrive.com'])
  })

  it('is empty when everything is registered', () => {
    expect(missingAliases(['a1.epuredrive.com'], ['a1.epuredrive.com'])).toEqual([])
  })
})
