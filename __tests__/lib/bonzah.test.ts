import { BONZAH_DEFAULT_URL, BONZAH_PRODUCTS, bonzahLink, isBonzahUrl } from '@/lib/insurance/bonzah'

describe('isBonzahUrl', () => {
  it('accepts https links on bonzah.com and its subdomains', () => {
    expect(isBonzahUrl('https://bonzah.com')).toBe(true)
    expect(isBonzahUrl('https://bonzah.com/?ref=epure')).toBe(true)
    expect(isBonzahUrl('https://rentalpoint.bonzah.com/partner/123')).toBe(true)
  })

  it('refuses other hosts, http and look-alikes', () => {
    expect(isBonzahUrl('http://bonzah.com')).toBe(false)
    expect(isBonzahUrl('https://bonzah.com.evil.com')).toBe(false)
    expect(isBonzahUrl('https://notbonzah.com')).toBe(false)
    expect(isBonzahUrl('https://user@bonzah.com')).toBe(false)
    expect(isBonzahUrl('javascript:alert(1)')).toBe(false)
    expect(isBonzahUrl('')).toBe(false)
    expect(isBonzahUrl(null)).toBe(false)
  })
})

describe('bonzahLink', () => {
  it("uses the operator's link when valid, else bonzah.com", () => {
    expect(bonzahLink('https://bonzah.com/r/abc')).toBe('https://bonzah.com/r/abc')
    expect(bonzahLink('https://example.com')).toBe(BONZAH_DEFAULT_URL)
    expect(bonzahLink(null)).toBe(BONZAH_DEFAULT_URL)
  })
})

describe('BONZAH_PRODUCTS', () => {
  it('links every product to its flyer on business.bonzah.com', () => {
    expect(BONZAH_PRODUCTS.map((p) => p.code)).toEqual(['CDW', 'RCLI', 'SLI', 'PAI'])
    for (const p of BONZAH_PRODUCTS) expect(p.flyer.startsWith('https://business.bonzah.com/flyers/')).toBe(true)
  })
})
