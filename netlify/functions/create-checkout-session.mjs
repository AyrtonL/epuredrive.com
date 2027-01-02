/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// DEPRECATED — This legacy Netlify function is disabled for security (2026-10-11).
// Unauthenticated, used only by the removed legacy static dashboard.
// Replaced by the billing page in /dashboard/settings/billing.

export default async () =>
  new Response(JSON.stringify({ error: 'This endpoint has been retired.' }), {
    status: 410,
    headers: { 'Content-Type': 'application/json' },
  });
