// DEPRECATED — This legacy Netlify function is disabled for security (2026-10-11).
// Trusted the tenant_id in `state` without checking the session (see gmail-oauth-start).
// Replaced by /api/integrations/turo/gmail/callback.

export default async () =>
  new Response(JSON.stringify({ error: 'This endpoint has been retired.' }), {
    status: 410,
    headers: { 'Content-Type': 'application/json' },
  });
