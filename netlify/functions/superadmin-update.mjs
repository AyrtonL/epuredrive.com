/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// Netlify Function — superadmin-update
// Updates a tenant's plan, notes, or owner contact info.
// Requires: SUPABASE_SERVICE_ROLE_KEY env var
// Auth: same as superadmin-stats (valid JWT + is_super_admin = true)

const SUPABASE_URL = process.env.SUPABASE_URL;

function sbHeaders(key) {
  return {
    'Authorization': `Bearer ${key}`,
    'apikey': key,
    'Content-Type': 'application/json',
    'Prefer': 'return=minimal',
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
    return new Response('Method not allowed', { status: 405 });
  }

  const authHeader = req.headers.get('authorization') || '';
  const token      = authHeader.replace(/^Bearer\s+/i, '').trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!token)                  return json(401, { error: 'Missing token' });
  if (!SUPABASE_URL || !serviceKey) return json(500, { error: 'Server config error' });

  // Verify JWT
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { 'Authorization': `Bearer ${token}`, 'apikey': serviceKey },
  });
  if (!userRes.ok) return json(401, { error: 'Invalid token' });
  const user = await userRes.json();

  // Check is_super_admin
  const profRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}&select=is_super_admin`, {
    headers: { 'Authorization': `Bearer ${serviceKey}`, 'apikey': serviceKey },
  });
  const profiles = await profRes.json();
  if (!profiles?.[0]?.is_super_admin) {
    return json(403, { error: 'Forbidden' });
  }

  // Parse body
  let body;
  try { body = JSON.parse(await req.text()); } catch { return json(400, { error: 'Invalid JSON' }); }

  const { tenantId, updates } = body;
  if (!tenantId || !updates) {
    return json(400, { error: 'tenantId and updates required' });
  }

  // Whitelist allowed fields
  const allowed = ['plan', 'notes', 'owner_name', 'owner_email', 'owner_phone'];
  const safe = {};
  allowed.forEach(k => { if (updates[k] !== undefined) safe[k] = updates[k]; });

  if (!Object.keys(safe).length) {
    return json(400, { error: 'No valid fields to update' });
  }

  // Validate plan value if present
  const validPlans = ['free', 'starter', 'pro', 'enterprise', 'suspended'];
  if (safe.plan && !validPlans.includes(safe.plan)) {
    return json(400, { error: 'Invalid plan value' });
  }

  const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/tenants?id=eq.${tenantId}`, {
    method: 'PATCH',
    headers: { 'Authorization': `Bearer ${serviceKey}`, 'apikey': serviceKey, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
    body: JSON.stringify(safe),
  });

  if (!patchRes.ok) {
    return json(500, { error: 'Update failed' });
  }

  return json(200, { ok: true });
};
