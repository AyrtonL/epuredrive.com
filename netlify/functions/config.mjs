/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// Netlify Function — config
// Returns public Supabase credentials for client-side initialization.
// These are public/anon credentials (not secrets) — RLS enforces security.

export default async () => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    return Response.json({ error: 'Server misconfigured' }, { status: 500 });
  }

  return Response.json(
    { url, key },
    { headers: { 'Cache-Control': 'public, max-age=3600' } },
  );
};
