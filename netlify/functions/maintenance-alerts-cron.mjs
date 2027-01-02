/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// Netlify Scheduled Function — maintenance-alerts-cron
// Runs daily (configured in netlify.toml).
// Delegates all logic to the Next.js API route at /api/cron/maintenance-alerts.
// Env vars required: CRON_SECRET, URL (auto-set by Netlify)

export default async () => {
  const secret = process.env.CRON_SECRET;
  const siteUrl = process.env.URL || 'http://localhost:3000';

  if (!secret) {
    console.error('[maintenance-alerts-cron] Missing CRON_SECRET');
    return new Response('Missing CRON_SECRET', { status: 500 });
  }

  const res = await fetch(`${siteUrl}/api/cron/maintenance-alerts`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}` },
  });

  const body = await res.text();
  console.log(`[maintenance-alerts-cron] Next.js route responded ${res.status}: ${body}`);
  return new Response(body, { status: res.status });
};
