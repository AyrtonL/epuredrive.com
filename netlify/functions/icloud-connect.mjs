/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// DEPRECATED — This legacy Netlify function is disabled for security (2026-10-11).
// No authentication: took tenant_id from the request body, so anyone could
// connect their own iCloud mailbox to another tenant and inject fake bookings.
// Replaced by /api/integrations/turo/icloud/connect.

export default async () =>
  new Response(JSON.stringify({ error: 'This endpoint has been retired.' }), {
    status: 410,
    headers: { 'Content-Type': 'application/json' },
  });
