/*! Runtime: Node 22. Touched Jan 2027 so Netlify builds a new bundle instead of reusing the Node 20 one. */
// Netlify Function — stripe-webhook (DEPRECATED)
// All Stripe webhook handling is now done by the Next.js API routes:
//   - Platform subscriptions: /api/stripe/webhook
//   - Connect payments:       /api/stripe/connect-webhook
//
// This stub remains so that any legacy Stripe webhook endpoint configured
// at /.netlify/functions/stripe-webhook returns a clear message instead of 404.
// Remove this file once the Stripe Dashboard endpoint has been updated.

export default async () => {
  console.warn('[stripe-webhook] DEPRECATED — migrate endpoint to /api/stripe/webhook')
  return Response.json(
    { error: 'This webhook endpoint is deprecated. Use /api/stripe/webhook instead.' },
    { status: 410 },
  )
}
