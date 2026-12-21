/**
 * POST /api/cron/domain-aliases
 * Makes sure every company's {slug}.epuredrive.com is registered on Netlify,
 * so no booking site shows Netlify's "Site not found". Only adds missing
 * subdomains; custom domains are left to the domain settings page, since
 * Netlify can only serve them once the company's DNS points here.
 * Old slugs in TENANT_SLUG_ALIASES are kept registered too, for their redirect.
 * Called hourly by Supabase pg_cron.
 * Requires: Authorization: Bearer <CRON_SECRET>
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensureDomainAliases, tenantSubdomains } from '@/lib/netlify/domain-aliases'
import { TENANT_SLUG_ALIASES } from '@/lib/utils/tenant-slug-aliases'

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createAdminClient()
  const { data: tenants, error } = await supabase.from('tenants').select('slug')
  if (error) {
    console.error('[cron/domain-aliases]', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Old slugs stay registered too, so their redirect in middleware is reachable.
  const slugs = [
    ...(tenants ?? []).map((t: { slug: string | null }) => t.slug),
    ...Object.keys(TENANT_SLUG_ALIASES),
  ]
  const result = await ensureDomainAliases(tenantSubdomains(slugs))
  if (result.error) {
    console.error('[cron/domain-aliases]', result.error)
    return NextResponse.json({ error: result.error }, { status: 502 })
  }
  if (result.added.length > 0) console.log('[cron/domain-aliases] added', result.added.join(', '))
  return NextResponse.json({ added: result.added })
}
