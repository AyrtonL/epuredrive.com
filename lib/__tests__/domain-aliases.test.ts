import { ensureDomainAliases, ensureTenantSubdomain, missingAliases, tenantSubdomains } from '../netlify/domain-aliases'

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

// ── ensureDomainAliases / ensureTenantSubdomain against a fake Netlify ───────

type Call = { method: string; body?: string[] }

/**
 * A fake Netlify site. `onPatch` can change what the next read returns, to
 * play another sign-up writing at the same moment.
 */
function fakeNetlify(initial: string[] | null, opts: { getStatus?: number; patchStatus?: number; onPatch?: (list: string[]) => string[] } = {}) {
  let aliases = initial
  const calls: Call[] = []
  const fetchImpl = async (_url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method ?? 'GET'
    if (method === 'PATCH') {
      const body = JSON.parse(init?.body ?? '{}').domain_aliases as string[]
      calls.push({ method, body })
      if (opts.patchStatus && opts.patchStatus >= 400) return { ok: false, status: opts.patchStatus, json: async () => ({}) }
      aliases = opts.onPatch ? opts.onPatch(body) : body
      return { ok: true, status: 200, json: async () => ({ domain_aliases: aliases }) }
    }
    calls.push({ method })
    if (opts.getStatus && opts.getStatus >= 400) return { ok: false, status: opts.getStatus, json: async () => ({ message: 'error' }) }
    return { ok: true, status: 200, json: async () => (aliases === null ? { name: 'site' } : { domain_aliases: aliases }) }
  }
  return { calls, fetchImpl, current: () => aliases }
}

describe('ensureDomainAliases', () => {
  const realFetch = global.fetch
  const realEnv = { token: process.env.NETLIFY_AUTH_TOKEN, site: process.env.NETLIFY_SITE_ID }
  const use = (fake: ReturnType<typeof fakeNetlify>) => {
    process.env.NETLIFY_AUTH_TOKEN = 'test-token'
    process.env.NETLIFY_SITE_ID = 'test-site'
    global.fetch = fake.fetchImpl as unknown as typeof fetch
  }
  const restore = () => {
    global.fetch = realFetch
    // Assigning undefined to process.env stores the string "undefined".
    if (realEnv.token === undefined) delete process.env.NETLIFY_AUTH_TOKEN
    else process.env.NETLIFY_AUTH_TOKEN = realEnv.token
    if (realEnv.site === undefined) delete process.env.NETLIFY_SITE_ID
    else process.env.NETLIFY_SITE_ID = realEnv.site
  }

  it('adds the missing host, keeps the others, and confirms it stuck', async () => {
    const fake = fakeNetlify(['rento.epuredrive.com', 'sswrental.autos'])
    use(fake)
    try {
      const result = await ensureDomainAliases(['new-co-1.epuredrive.com'], { retryDelayMs: 0 })
      expect(result).toEqual({ added: ['new-co-1.epuredrive.com'], error: null })
      expect(fake.current()).toEqual(['rento.epuredrive.com', 'sswrental.autos', 'new-co-1.epuredrive.com'])
    } finally {
      restore()
    }
  })

  it('retries when another sign-up overwrites the list at the same moment', async () => {
    let raced = false
    const fake = fakeNetlify(['rento.epuredrive.com'], {
      // The first write is lost: another sign-up wrote its own list right after.
      onPatch: (list) => {
        if (raced) return list
        raced = true
        return ['rento.epuredrive.com', 'other-co-2.epuredrive.com']
      },
    })
    use(fake)
    try {
      const result = await ensureDomainAliases(['new-co-1.epuredrive.com'], { retryDelayMs: 0 })
      expect(result.error).toBe(null)
      expect(fake.current()).toEqual(['rento.epuredrive.com', 'other-co-2.epuredrive.com', 'new-co-1.epuredrive.com'])
      expect(fake.calls.filter((c) => c.method === 'PATCH').length).toBe(2)
    } finally {
      restore()
    }
  })

  it('never writes when the read has no alias list', async () => {
    const fake = fakeNetlify(null)
    use(fake)
    try {
      const result = await ensureDomainAliases(['new-co-1.epuredrive.com'], { retryDelayMs: 0 })
      expect(result.added).toEqual([])
      expect(result.error === null).toBe(false)
      expect(fake.calls.filter((c) => c.method === 'PATCH').length).toBe(0)
    } finally {
      restore()
    }
  })

  it('never writes when Netlify refuses the read', async () => {
    const fake = fakeNetlify(['rento.epuredrive.com'], { getStatus: 429 })
    use(fake)
    try {
      const result = await ensureDomainAliases(['new-co-1.epuredrive.com'], { retryDelayMs: 0 })
      expect(result.error).toBe('Netlify error 429 while reading site')
      expect(fake.calls.filter((c) => c.method === 'PATCH').length).toBe(0)
    } finally {
      restore()
    }
  })

  it('reports a refused write instead of claiming success', async () => {
    const fake = fakeNetlify(['rento.epuredrive.com'], { patchStatus: 422 })
    use(fake)
    try {
      const result = await ensureDomainAliases(['new-co-1.epuredrive.com'], { retryDelayMs: 0 })
      expect(result).toEqual({ added: [], error: 'Netlify error 422 while adding domain aliases' })
    } finally {
      restore()
    }
  })

  it('ensureTenantSubdomain skips slugs that cannot be a subdomain, without calling Netlify', async () => {
    const fake = fakeNetlify(['rento.epuredrive.com'])
    use(fake)
    try {
      const result = await ensureTenantSubdomain('bad-slug-')
      expect(result.added).toEqual([])
      expect(fake.calls.length).toBe(0)
    } finally {
      restore()
    }
  })

  it('ensureTenantSubdomain registers a new company', async () => {
    const fake = fakeNetlify([])
    use(fake)
    try {
      const result = await ensureTenantSubdomain('acme-1797000000000', { retryDelayMs: 0 })
      expect(result).toEqual({ added: ['acme-1797000000000.epuredrive.com'], error: null })
    } finally {
      restore()
    }
  })
})
