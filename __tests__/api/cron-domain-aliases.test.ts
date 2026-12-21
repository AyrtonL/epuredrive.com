/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'

jest.mock('../../lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => Promise.resolve({ data: [{ slug: 'epurerental' }, { slug: 'acme' }], error: null }) }),
  }),
}))
const ensureDomainAliases = jest.fn(async (..._args: unknown[]) => ({ added: [], error: null }))
jest.mock('../../lib/netlify/domain-aliases', () => ({
  ...jest.requireActual('../../lib/netlify/domain-aliases'),
  ensureDomainAliases: (...args: unknown[]) => ensureDomainAliases(...args),
}))

import { POST } from '../../app/api/cron/domain-aliases/route'

describe('POST /api/cron/domain-aliases', () => {
  beforeEach(() => {
    process.env.CRON_SECRET = 'secret'
    ensureDomainAliases.mockClear()
  })

  it('keeps old tenant subdomains registered next to the current ones', async () => {
    const req = new NextRequest('https://epuredrive.com/api/cron/domain-aliases', {
      method: 'POST',
      headers: { authorization: 'Bearer secret' },
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(ensureDomainAliases).toHaveBeenCalledWith([
      'acme.epuredrive.com',
      'epurecarent.epuredrive.com',
      'epurerental.epuredrive.com',
    ])
  })

  it('rejects calls without the cron secret', async () => {
    const res = await POST(new NextRequest('https://epuredrive.com/api/cron/domain-aliases', { method: 'POST' }))
    expect(res.status).toBe(401)
    expect(ensureDomainAliases).not.toHaveBeenCalled()
  })
})
