/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// Netlify Function — update-user-role
// Allows an admin to change another user's role within the same tenant.
// Uses service role key to bypass RLS.
// Requires: SUPABASE_SERVICE_ROLE_KEY env var

const SUPABASE_URL = process.env.SUPABASE_URL;
const ALLOWED_ROLES = ['admin', 'finance', 'staff'];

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

  // Verify caller is authenticated
  const authHeader = req.headers.get('authorization') || '';
  const callerToken = authHeader.replace('Bearer ', '').trim();
  if (!callerToken) {
    return json(401, { error: 'Unauthorized' });
  }

  let body;
  try { body = JSON.parse(await req.text()); }
  catch { return json(400, { error: 'Invalid JSON' }); }

  const { targetUserId, newRole } = body;
  if (!targetUserId || !newRole) {
    return json(400, { error: 'targetUserId and newRole are required' });
  }
  if (!ALLOWED_ROLES.includes(newRole)) {
    return json(400, { error: 'Invalid role' });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !serviceKey) {
    return json(500, { error: 'Server misconfigured' });
  }

  const serviceHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${serviceKey}`,
    'apikey': serviceKey,
  };

  // Verify the caller is an admin in the same tenant as the target user
  const callerRes = await fetch(
    `${SUPABASE_URL}/auth/v1/user`,
    { headers: { 'Authorization': `Bearer ${callerToken}`, 'apikey': serviceKey } }
  );
  const callerAuth = await callerRes.json();
  const callerId = callerAuth?.id;
  if (!callerId) {
    return json(401, { error: 'Could not verify caller identity' });
  }

  // Get caller profile
  const callerProfileRes = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?id=eq.${callerId}&select=tenant_id,role&limit=1`,
    { headers: serviceHeaders }
  );
  const callerProfiles = await callerProfileRes.json();
  const callerProfile = callerProfiles[0];
  if (!callerProfile || callerProfile.role !== 'admin') {
    return json(403, { error: 'Only admins can change roles' });
  }

  // Prevent self-role changes via this endpoint
  if (callerId === targetUserId) {
    return json(400, { error: 'Cannot change your own role' });
  }

  // Verify target is in the same tenant
  const targetRes = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?id=eq.${targetUserId}&select=tenant_id&limit=1`,
    { headers: serviceHeaders }
  );
  const targetProfiles = await targetRes.json();
  const targetProfile = targetProfiles[0];
  if (!targetProfile || targetProfile.tenant_id !== callerProfile.tenant_id) {
    return json(403, { error: 'Cannot modify users from another tenant' });
  }

  // Update the role
  const updateRes = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?id=eq.${targetUserId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ role: newRole }),
    }
  );

  if (!updateRes.ok) {
    const err = await updateRes.json();
    return json(400, { error: err.message || 'Update failed' });
  }

  return json(200, { ok: true });
};
