/**
 * POST /api/stripe/payment-intent
 * Creates a Stripe PaymentIntent for one-time bookings.
 * Requires: STRIPE_SECRET_KEY
 */

import { NextRequest, NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'
import { stripeEnv } from '@/lib/stripe'

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://epuredrive.com'

const CORS = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false
  try {
    const { hostname } = new URL(origin)
    if (hostname === 'epuredrive.com' || hostname.endsWith('.epuredrive.com')) return true
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true
    return false
  } catch {
    return false
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS })
}

export async function POST(request: NextRequest) {
  // Rate limit: 10 requests per minute per IP
  const rateLimited = rateLimit(request, 'stripe-payment-intent', { windowMs: 60_000, max: 10 })
  if (rateLimited) return rateLimited

  // Origin validation
  const origin = request.headers.get('origin')
  if (!isAllowedOrigin(origin)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: CORS })
  }

  const stripeKey = stripeEnv.secretKey
  if (!stripeKey) {
    return NextResponse.json({ error: 'Payment service not configured' }, { status: 500, headers: CORS })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400, headers: CORS })
  }

  const { amount, currency = 'usd', carName, pickupDate, returnDate, customerEmail } =
    body as Record<string, string | number>

  const amountCents = Math.round(Number(amount))
  if (!amountCents || amountCents < 50) {
    return NextResponse.json({ error: 'Invalid amount' }, { status: 400, headers: CORS })
  }

  const params = new URLSearchParams({
    amount: String(amountCents),
    currency: String(currency),
    'automatic_payment_methods[enabled]': 'true',
    description: `Rental: ${carName || 'Vehicle'} (${pickupDate} – ${returnDate})`,
    'metadata[car_name]': String(carName || ''),
    'metadata[pickup_date]': String(pickupDate || ''),
    'metadata[return_date]': String(returnDate || ''),
  })
  if (customerEmail) params.set('receipt_email', String(customerEmail))

  const stripeRes = await fetch('https://api.stripe.com/v1/payment_intents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  })

  const intent = await stripeRes.json()
  if (intent.error) {
    console.error('[stripe/payment-intent] Stripe error:', intent.error.message)
    return NextResponse.json({ error: 'Payment could not be processed' }, { status: 402, headers: CORS })
  }

  return NextResponse.json({ clientSecret: intent.client_secret }, { headers: CORS })
}
