import Stripe from 'stripe'

/**
 * Stripe test mode.
 *
 * Netlify deploy previews and branch deploys (for example the `staging`
 * branch) run against Stripe in test mode so nothing there can charge a real
 * card. next.config.mjs sets STRIPE_TEST_MODE=1 at build time for every
 * Netlify context except production. In test mode every Stripe setting is read
 * from its STRIPE_TEST_* twin, and there is deliberately no fallback to the
 * live value: a preview without test keys simply has Stripe turned off.
 */
export function isStripeTestMode(): boolean {
  return process.env.STRIPE_TEST_MODE === '1'
}

/** Live and test values, picked by the current mode. */
export const stripeEnv = {
  get secretKey() {
    return isStripeTestMode() ? process.env.STRIPE_TEST_SECRET_KEY : process.env.STRIPE_SECRET_KEY
  },
  get publishableKey() {
    return isStripeTestMode() ? process.env.STRIPE_TEST_PUBLISHABLE_KEY : process.env.STRIPE_PUBLISHABLE_KEY
  },
  /** Signing secret of the platform webhook (/api/stripe/webhook). */
  get webhookSecret() {
    return isStripeTestMode() ? process.env.STRIPE_TEST_WEBHOOK_SECRET : process.env.STRIPE_WEBHOOK_SECRET
  },
  /** Signing secret of the Connect webhook (/api/stripe/connect-webhook). */
  get connectWebhookSecret() {
    return isStripeTestMode()
      ? process.env.STRIPE_TEST_CONNECT_WEBHOOK_SECRET
      : process.env.STRIPE_CONNECT_WEBHOOK_SECRET
  },
  get pricePro() {
    return isStripeTestMode() ? process.env.STRIPE_TEST_PRICE_PRO : process.env.STRIPE_PRICE_PRO
  },
  get priceMax() {
    return isStripeTestMode() ? process.env.STRIPE_TEST_PRICE_MAX : process.env.STRIPE_PRICE_MAX
  },
}

export function getStripe(): Stripe | null {
  const key = stripeEnv.secretKey
  if (!key) return null
  return new Stripe(key)
}
