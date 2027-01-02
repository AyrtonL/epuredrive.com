import { agreementStoragePath, signAgreementFileUrl } from '@/lib/agreements/storage'

const BASE = 'https://brwzjwbpguiignrxvjdc.supabase.co/storage/v1/object'

describe('agreementStoragePath', () => {
  it('extracts the path from a stored public URL', () => {
    expect(agreementStoragePath(`${BASE}/public/agreements/signatures/t1/r1-123.png`)).toBe('signatures/t1/r1-123.png')
  })
  it('handles signed URLs and strips the query', () => {
    expect(agreementStoragePath(`${BASE}/sign/agreements/pdfs/t1/r1.pdf?token=abc`)).toBe('pdfs/t1/r1.pdf')
  })
  it('accepts a bare path', () => {
    expect(agreementStoragePath('templates/t1/agreement-template.html')).toBe('templates/t1/agreement-template.html')
  })
  it('ignores other buckets, hosts and data URLs', () => {
    expect(agreementStoragePath(`${BASE}/public/car-images/a.png`)).toBeNull()
    expect(agreementStoragePath('https://example.com/a.png')).toBeNull()
    expect(agreementStoragePath('data:image/png;base64,AAAA')).toBeNull()
    expect(agreementStoragePath(null)).toBeNull()
  })
})

describe('signAgreementFileUrl', () => {
  function fakeAdmin(result: { data: { signedUrl: string } | null; error: unknown }) {
    const createSignedUrl = jest.fn().mockResolvedValue(result)
    const from = jest.fn().mockReturnValue({ createSignedUrl })
    return { client: { storage: { from } } as never, from, createSignedUrl }
  }

  it('signs files in the agreements bucket', async () => {
    const { client, from, createSignedUrl } = fakeAdmin({ data: { signedUrl: 'https://signed' }, error: null })
    await expect(signAgreementFileUrl(client, `${BASE}/public/agreements/signatures/t1/x.png`)).resolves.toBe('https://signed')
    expect(from).toHaveBeenCalledWith('agreements')
    expect(createSignedUrl).toHaveBeenCalledWith('signatures/t1/x.png', 3600)
  })
  it('returns null when signing fails', async () => {
    const { client } = fakeAdmin({ data: null, error: new Error('nope') })
    await expect(signAgreementFileUrl(client, `${BASE}/public/agreements/signatures/t1/x.png`)).resolves.toBeNull()
  })
  it('leaves non-bucket values unchanged', async () => {
    const { client, createSignedUrl } = fakeAdmin({ data: null, error: null })
    await expect(signAgreementFileUrl(client, 'data:image/png;base64,AAAA')).resolves.toBe('data:image/png;base64,AAAA')
    expect(createSignedUrl).not.toHaveBeenCalled()
  })
})
