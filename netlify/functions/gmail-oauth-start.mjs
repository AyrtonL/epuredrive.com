/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// DEPRECATED — This legacy Netlify function is disabled for security (2026-10-11).
// No authentication: put any ?tenant_id= into the OAuth state, so anyone could
// connect their own Gmail to another tenant and inject fake Turo bookings.
// Replaced by /api/integrations/turo/gmail/start.

export default async () =>
  new Response(JSON.stringify({ error: 'This endpoint has been retired.' }), {
    status: 410,
    headers: { 'Content-Type': 'application/json' },
  });
