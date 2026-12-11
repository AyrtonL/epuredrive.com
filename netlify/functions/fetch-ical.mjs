// DEPRECATED — This legacy Netlify function is disabled for security (2026-10-11).
// Open proxy: fetched any URL for anyone (no auth, no host allowlist).
// Replaced by /api/fetch-ical.

export default async () =>
  new Response(JSON.stringify({ error: 'This endpoint has been retired.' }), {
    status: 410,
    headers: { 'Content-Type': 'application/json' },
  });
