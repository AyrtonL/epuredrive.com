import { normalizeMetaPixelId } from '@/lib/marketing/metaPixelId'

describe('normalizeMetaPixelId', () => {
  it('accepts a plain numeric pixel id and trims spaces', () => {
    expect(normalizeMetaPixelId(' 1234567890123456 ')).toEqual({ id: '1234567890123456', error: null })
  })

  it('treats empty input as "no pixel"', () => {
    expect(normalizeMetaPixelId('')).toEqual({ id: null, error: null })
    expect(normalizeMetaPixelId(null)).toEqual({ id: null, error: null })
  })

  it('rejects anything that is not 10–20 digits (blocks script injection into the page)', () => {
    expect(normalizeMetaPixelId('12345').error).toBeTruthy()
    expect(normalizeMetaPixelId("123');alert(1);//").error).toBeTruthy()
    expect(normalizeMetaPixelId('fbq-1234567890').error).toBeTruthy()
  })
})
