/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// Netlify Function — superadmin-stats
// Returns all tenants with aggregated metrics for the super admin panel.
// Requires: SUPABASE_SERVICE_ROLE_KEY env var
// Auth: caller must pass a valid Supabase JWT in Authorization header
//       AND their profile must have is_super_admin = true

const SUPABASE_URL = process.env.SUPABASE_URL;

function sbHeaders(key) {
  return {
    'Authorization': `Bearer ${key}`,
    'apikey': key,
    'Content-Type': 'application/json',
  };
}

async function sbGet(path, key) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: sbHeaders(key) });
  if (!res.ok) throw new Error(`Supabase GET ${path} failed: ${res.status}`);
  return res.json();
}

function json(status, data, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export default async (req) => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const authHeader = req.headers.get('authorization') || '';
  const token      = authHeader.replace(/^Bearer\s+/i, '').trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!token)                  return json(401, { error: 'Missing token' });
  if (!SUPABASE_URL || !serviceKey) return json(500, { error: 'Server config error' });

  // 1 — Verify JWT and get user id
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { 'Authorization': `Bearer ${token}`, 'apikey': serviceKey },
  });
  if (!userRes.ok) return json(401, { error: 'Invalid token' });
  const user = await userRes.json();

  // 2 — Check is_super_admin
  const profiles = await sbGet(`profiles?id=eq.${user.id}&select=is_super_admin`, serviceKey);
  if (!profiles?.[0]?.is_super_admin) {
    return json(403, { error: 'Forbidden — super admin only' });
  }

  // 3 — Fetch all data
  const [tenants, cars, reservations, allProfiles] = await Promise.all([
    sbGet('tenants?select=*&order=created_at.desc', serviceKey),
    sbGet('cars?select=id,tenant_id', serviceKey),
    sbGet('reservations?select=tenant_id,total_amount,pickup_date,status,created_at', serviceKey),
    sbGet('profiles?select=id,tenant_id,full_name,role,created_at&order=created_at.desc', serviceKey),
  ]);

  // 4 — Aggregate cars per tenant
  const carsByTenant = {};
  (cars || []).forEach(c => {
    if (c.tenant_id) carsByTenant[c.tenant_id] = (carsByTenant[c.tenant_id] || 0) + 1;
  });

  // 5 — Aggregate reservations per tenant
  const today      = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 7) + '-01';
  const stats      = {};
  (reservations || []).forEach(r => {
    if (!r.tenant_id || r.status === 'cancelled') return;
    if (!stats[r.tenant_id]) stats[r.tenant_id] = { bookings: 0, totalRevenue: 0, monthlyRevenue: 0, lastBooking: null };
    stats[r.tenant_id].bookings++;
    stats[r.tenant_id].totalRevenue   += parseFloat(r.total_amount) || 0;
    if (r.pickup_date >= monthStart)
      stats[r.tenant_id].monthlyRevenue += parseFloat(r.total_amount) || 0;
    if (!stats[r.tenant_id].lastBooking || r.created_at > stats[r.tenant_id].lastBooking)
      stats[r.tenant_id].lastBooking = r.created_at;
  });

  // 6 — Get owner email from profiles (first admin per tenant)
  const ownerByTenant = {};
  (allProfiles || []).forEach(p => {
    if (p.tenant_id && p.role === 'admin' && !ownerByTenant[p.tenant_id]) {
      ownerByTenant[p.tenant_id] = { name: p.full_name, profileId: p.id };
    }
  });

  // 7 — Enrich tenants
  const TRIAL_DAYS = 14;
  const enriched = (tenants || []).map(t => {
    const trialMs = t.trial_started_at ? Date.now() - new Date(t.trial_started_at) : 0;
    const trialDaysLeft = t.plan === 'trial'
      ? Math.max(0, TRIAL_DAYS - Math.floor(trialMs / 86400000))
      : null;
    return {
      ...t,
      cars:           carsByTenant[t.id] || 0,
      bookings:       stats[t.id]?.bookings        || 0,
      totalRevenue:   stats[t.id]?.totalRevenue     || 0,
      monthlyRevenue: stats[t.id]?.monthlyRevenue   || 0,
      lastBooking:    stats[t.id]?.lastBooking       || null,
      trialDaysLeft,
      ownerName:      ownerByTenant[t.id]?.name || t.owner_name || null,
    };
  });

  return json(200, { tenants: enriched }, { 'Access-Control-Allow-Origin': '*' });
};
