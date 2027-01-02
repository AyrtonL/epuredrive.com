/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// DEPRECATED — This legacy Netlify function is disabled for security (2026-10-11).
// Trusted the tenant_id in `state` without checking the session (see gmail-oauth-start).
// Replaced by /api/integrations/turo/gmail/callback.

export default async () =>
  new Response(JSON.stringify({ error: 'This endpoint has been retired.' }), {
    status: 410,
    headers: { 'Content-Type': 'application/json' },
  });
