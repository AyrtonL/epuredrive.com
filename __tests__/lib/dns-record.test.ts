import { dnsRecordFor } from '@/lib/utils/dns-record'

describe('dnsRecordFor', () => {
  it('gives a CNAME with the part in front for a subdomain', () => {
    expect(dnsRecordFor('rentals.brand.com')).toEqual({ type: 'CNAME', host: 'rentals', value: 'epuredrivecom.netlify.app', isRoot: false })
    expect(dnsRecordFor('a.b.brand.com').host).toBe('a.b')
  })
  it('gives an A record for a root domain', () => {
    expect(dnsRecordFor('sswrental.autos')).toEqual({ type: 'A', host: '@', value: '75.2.60.5', isRoot: true })
    expect(dnsRecordFor('brand.co.uk').type).toBe('A')
    expect(dnsRecordFor('rentals.brand.co.uk').host).toBe('rentals')
  })
  it('ignores a pasted https:// and path', () => {
    expect(dnsRecordFor('https://Rentals.Brand.com/cars').host).toBe('rentals')
  })
})
