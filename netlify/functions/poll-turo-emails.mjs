/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// Netlify Scheduled Function — poll-turo-emails
// Runs every 15 min (configured in netlify.toml).
// Delegates all logic to the Next.js API route.
// Env vars required: CRON_SECRET, URL (auto-set by Netlify)

export default async () => {
  const secret = process.env.CRON_SECRET;
  const siteUrl = process.env.URL || 'http://localhost:3000';

  if (!secret) {
    console.error('[poll-turo-emails] Missing CRON_SECRET');
    return new Response('Missing CRON_SECRET', { status: 500 });
  }

  const res = await fetch(`${siteUrl}/api/cron/poll-turo-emails`, {
    headers: { Authorization: `Bearer ${secret}` },
  });

  const body = await res.text();
  console.log(`[poll-turo-emails] Next.js route responded ${res.status}: ${body}`);
  return new Response(body, { status: res.status });
};
