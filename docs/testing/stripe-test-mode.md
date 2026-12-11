# Stripe test mode (staging and deploy previews)

Deploy previews and the `staging` branch deploy run Stripe in **test mode**.
Production (`epuredrive.com`) always uses the live keys.

Staging site: https://staging--epuredrivecom.netlify.app (Netlify branch deploy of `staging`).

## How it switches

`next.config.mjs` reads Netlify's `CONTEXT` at build time. Any context other
than `production` sets `STRIPE_TEST_MODE=1` and points `NEXT_PUBLIC_APP_URL`
at the deploy's own URL. `lib/stripe/index.ts` then reads the `STRIPE_TEST_*`
variables and never falls back to the live ones.

## Netlify variables (test)

| Variable | What it is |
| --- | --- |
| `STRIPE_TEST_SECRET_KEY` | Test secret key (`sk_test_…`, full access) |
| `STRIPE_TEST_PUBLISHABLE_KEY` | Test publishable key (`pk_test_…`) |
| `STRIPE_TEST_WEBHOOK_SECRET` | Signing secret of the test platform webhook (`/api/stripe/webhook`) |
| `STRIPE_TEST_CONNECT_WEBHOOK_SECRET` | Signing secret of the test Connect webhook (`/api/stripe/connect-webhook`) |
| `STRIPE_TEST_PRICE_PRO` | Test price for the Pro plan |
| `STRIPE_TEST_PRICE_MAX` | Test price for the Max plan |

Both test webhooks point at `https://staging--epuredrivecom.netlify.app`, so
webhook-driven flows (subscriptions, deposits, ID checks) only complete on the
`staging` branch deploy, not on numbered deploy previews.

## Shared database

Staging uses the same Supabase project as production. Reservations created in
test mode are stored with `stripe_livemode = false`, and the deposit-holds cron
on each site only touches its own mode. Use a separate test account and test
rental so live data stays clean.

## Test cards

- `4242 4242 4242 4242`: succeeds
- `4000 0025 0000 3155`: asks for 3D Secure
- `4000 0000 0000 9995`: declined (insufficient funds)

Any future expiry date and any CVC work.
