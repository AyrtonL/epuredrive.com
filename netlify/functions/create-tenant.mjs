/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// Netlify Function — create-tenant
// Creates a tenant + profile row using service role key (bypasses RLS).
// Auth: requires a valid Supabase access token in the Authorization header.
// The userId is taken from the verified token — never trust the body.
// Env vars required:
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//   NETLIFY_SITE_ID       — auto-registers {slug}.epuredrive.com as a domain alias
//   NETLIFY_AUTH_TOKEN    — personal access token with site:write scope
//   RESEND_API_KEY        — sends welcome + admin-notify emails (skipped if unset)
//   ADMIN_NOTIFY_EMAIL    — recipient for the new-signup admin alert (skipped if unset)

const SUPABASE_URL = process.env.SUPABASE_URL;

async function sendResendEmail({ to, subject, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  const from = process.env.RESEND_FROM_EMAIL || 'notifications@epuredrive.com';
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to, subject, html }),
    });
  } catch (err) {
    console.error('[create-tenant] Email send failed:', err?.message || err);
  }
}

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function brandedEmail({ headline, body }) {
  return `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f2f2f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f2f2f2;">
    <tr><td align="center" style="padding:32px 16px;">
      <table width="600" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;width:100%;background:#ffffff;">
        <tr><td style="padding:40px 32px 36px;">
          <h1 style="margin:0 0 16px;font-size:24px;font-weight:900;color:#000;line-height:1.2;letter-spacing:-0.02em;">${headline}</h1>
          <div style="font-size:14px;color:#555;line-height:1.7;">${body}</div>
        </td></tr>
        <tr><td style="padding:16px 32px;border-top:1px solid #f0f0f0;">
          <p style="margin:0;font-size:10px;color:#ccc;">© ${new Date().getFullYear()} éPure Drive &nbsp;·&nbsp; epuredrive.com</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

// Registers {slug}.epuredrive.com on this Netlify site and reads the list back
// to confirm it stuck. Mirrors ensureDomainAliases in lib/netlify/domain-aliases.ts
// (this function is bundled on its own). Netlify only takes the whole alias
// list, so a sign-up at the same moment can overwrite ours: re-read and retry.
// A read that doesn't return a real list never leads to a write, since writing
// back a list we never read would drop every other company's address.
async function registerSubdomain(slug) {
  const netlifyToken = process.env.NETLIFY_AUTH_TOKEN;
  const netlifySiteId = process.env.NETLIFY_SITE_ID;
  if (!netlifyToken || !netlifySiteId) {
    console.error('[create-tenant] Missing NETLIFY_AUTH_TOKEN or NETLIFY_SITE_ID — subdomain not registered:', slug);
    return false;
  }
  const alias = `${slug}.epuredrive.com`;
  const siteUrl = `https://api.netlify.com/api/v1/sites/${netlifySiteId}`;
  const netlifyHeaders = {
    'Authorization': `Bearer ${netlifyToken}`,
    'Content-Type': 'application/json',
  };
  const readAliases = async () => {
    const res = await fetch(siteUrl, { headers: netlifyHeaders });
    if (!res.ok) throw new Error(`Netlify error ${res.status} while reading site`);
    const site = await res.json().catch(() => null);
    // A real site always has the field (an empty list when there are none).
    const list = site?.domain_aliases;
    if (!Array.isArray(list)) throw new Error('Netlify returned no readable alias list');
    return list;
  };
  const has = (list) => list.some((a) => String(a).toLowerCase() === alias);

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      if (attempt > 1) await new Promise((r) => setTimeout(r, 400 * (attempt - 1)));
      const current = await readAliases();
      if (has(current)) return true;
      const patchRes = await fetch(siteUrl, {
        method: 'PATCH',
        headers: netlifyHeaders,
        body: JSON.stringify({ domain_aliases: [...current, alias] }),
      });
      if (!patchRes.ok) throw new Error(`Netlify error ${patchRes.status} while adding alias`);
    } catch (err) {
      console.error(`[create-tenant] subdomain registration try ${attempt} failed:`, err?.message || err);
    }
  }
  try {
    if (has(await readAliases())) return true;
  } catch (err) {
    console.error('[create-tenant] subdomain check failed:', err?.message || err);
  }
  console.error('[create-tenant] subdomain still not registered after 3 tries (hourly job will retry):', alias);
  return false;
}

// Same data as lib/fleet/sample-car.ts (this function can't import TypeScript).
function sampleCar(tenantId) {
  const gallery = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `assets/images/Audi A3/car_${n}.jpg`);
  return {
    tenant_id: tenantId,
    is_sample: true,
    make: 'Audi',
    model: 'A3',
    model_full: 'A3 2.0 FWD',
    year: 2017,
    daily_rate: 50,
    image_url: gallery[0],
    gallery,
    category: 'sedan',
    badge: 'Sample',
    seats: 5,
    transmission: 'Auto',
    hp: '186 HP',
    features: ['Premium Audio', 'Heated Seats', 'Bluetooth Integration'],
    description: 'This is a sample car so you can look around. It is not on your booking site. It goes away when you add your first car.',
    status: 'active',
    notes: 'Sample car: not shown on your booking site and cannot be booked. It is removed when you add your first car.',
  };
}

function json(status, data, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export default async (req) => {
  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !serviceKey) {
    return json(500, { error: 'Server misconfigured' });
  }

  // 0 — Verify caller's Supabase JWT
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return json(401, { error: 'Missing Authorization header' });
  }

  const verifyRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'apikey': serviceKey,
    },
  });
  if (!verifyRes.ok) {
    return json(401, { error: 'Invalid or expired session' });
  }
  const verifiedUser = await verifyRes.json();
  const userId = verifiedUser?.id;
  const email = verifiedUser?.email;
  if (!userId) {
    return json(401, { error: 'Could not verify user' });
  }

  let body = {};
  try {
    const raw = await req.text();
    body = raw ? JSON.parse(raw) : {};
  } catch { return json(400, { error: 'Invalid JSON' }); }

  const company = body.company;

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${serviceKey}`,
    'apikey': serviceKey,
    'Prefer': 'return=representation',
  };

  // 1 — Check if user already has a profile with a tenant
  const profileRes = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?id=eq.${userId}&select=tenant_id&limit=1`,
    { headers }
  );
  // A failed read must never look like "no tenant" — that re-provisioned an
  // existing user into a new empty tenant on 2026-10-13.
  if (!profileRes.ok) {
    return json(503, { error: 'Could not read profile — try again' });
  }
  const profiles = await profileRes.json();
  const hasProfile = Array.isArray(profiles) && profiles.length > 0;
  if (profiles[0]?.tenant_id) {
    return json(200, { tenantId: profiles[0].tenant_id });
  }

  // 2 — Create tenant
  const name = company || email?.split('@')[0] || 'My Fleet';
  const rawSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) + '-' + Date.now();
  const slug = rawSlug.slice(0, 63);
  const tenantRes = await fetch(`${SUPABASE_URL}/rest/v1/tenants`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name,
      slug,
      plan: 'free',
      // Contact email shown to renters and owners; editable in Settings.
      owner_email: email || null,
    }),
  });
  const tenants = await tenantRes.json();
  if (!tenantRes.ok) {
    return json(400, { error: tenants.message || 'Failed to create tenant' });
  }
  const tenantId = tenants[0]?.id;
  if (!tenantId) {
    return json(500, { error: 'Tenant created but no ID returned' });
  }

  // 3 — Link the profile: insert a new one, or fill ONLY a null tenant_id on
  // an existing one (never replace a tenant or the existing role).
  const profileWriteRes = hasProfile
    ? await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${userId}&tenant_id=is.null`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ tenant_id: tenantId }),
      })
    : await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: userId, tenant_id: tenantId, role: 'admin' }),
      });
  if (!profileWriteRes.ok) {
    const profileErr = await profileWriteRes.json().catch(() => ({}));
    return json(500, { error: profileErr.message || 'Tenant created but profile write failed' });
  }

  // 3b — A sample car so the new account doesn't open an empty dashboard.
  // Hidden from the booking site and not bookable (is_sample), and removed
  // when the operator adds their first real car. Best effort: a failure here
  // must not fail the signup.
  try {
    const sampleRes = await fetch(`${SUPABASE_URL}/rest/v1/cars`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify(sampleCar(tenantId)),
    });
    if (!sampleRes.ok) console.error('[create-tenant] sample car insert failed:', sampleRes.status, await sampleRes.text());
  } catch (err) {
    console.error('[create-tenant] sample car insert failed:', err?.message || err);
  }

  // 4 — Register {slug}.epuredrive.com before the emails, so a slow email
  // send can't run the function out of time before the site is reachable.
  await registerSubdomain(slug);

  // 5 — Notify: welcome email to the user, alert email to the admin
  const operatorName = company || email?.split('@')[0] || 'there';
  const adminEmail = process.env.ADMIN_NOTIFY_EMAIL;
  const notifyEmails = [];
  if (email) {
    notifyEmails.push(sendResendEmail({
      to: email,
      subject: 'Welcome to éPure Drive — Your account is ready',
      html: brandedEmail({
        headline: `Welcome, ${esc(operatorName)}.`,
        body: 'Your account is ready. Start building your fleet, customizing your rental site, and accepting bookings online.',
      }),
    }));
  }
  if (adminEmail) {
    notifyEmails.push(sendResendEmail({
      to: adminEmail,
      subject: `New signup: ${company || email || 'unknown'}`,
      html: brandedEmail({
        headline: 'New tenant registered.',
        body: `Email: ${esc(email || '—')}<br/>Company: ${esc(company || '—')}<br/>Slug: ${esc(slug)}<br/>When: ${new Date().toISOString()}`,
      }),
    }));
  }
  await Promise.allSettled(notifyEmails);

  return json(200, { tenantId, slug });
};
