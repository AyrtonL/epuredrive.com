import { BONZAH_DEFAULT_URL, BONZAH_PRODUCTS, bonzahAvailable, bonzahLink, isBonzahUrl, loadBonzahSettings } from '@/lib/insurance/bonzah'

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

describe('Bonzah pilot', () => {
  it('is only available to pilot companies', () => {
    expect(bonzahAvailable('8be5b928-ca59-4b29-a34b-75b18c9273db')).toBe(true)
    expect(bonzahAvailable('00000000-0000-0000-0000-000000000000')).toBe(false)
    expect(bonzahAvailable(null)).toBe(false)
  })
  it('reads as off for other companies even if their row says on', async () => {
    const supabase = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { bonzah_enabled: true, bonzah_url: null }, error: null }) }) }) }) }
    expect((await loadBonzahSettings(supabase, 'other-tenant')).enabled).toBe(false)
    expect((await loadBonzahSettings(supabase, '8be5b928-ca59-4b29-a34b-75b18c9273db')).enabled).toBe(true)
  })
})
