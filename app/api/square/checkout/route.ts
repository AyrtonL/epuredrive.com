import { NextRequest, NextResponse } from 'next/server'
import { Currency } from 'square'
import { getSquareClient } from '@/lib/square/client'
import { refreshSquareToken } from '@/lib/square/oauth'
import { createAdminClient } from '@/lib/supabase/admin'
import { rateLimit } from '@/lib/rate-limit'
import { decryptSquareToken, encryptSquareToken } from '@/lib/square/token-crypto'
import { getCardSurchargeRate } from '@/lib/pricing/cardSurcharge'
import { isAllowedBookingOrigin } from '@/lib/booking/origin'
import { prepareBooking } from '@/lib/booking/prepare'
import { isValidPhone } from '@/lib/booking/customer'
import type { PickupLocation } from '@/lib/supabase/types'
import crypto from 'crypto'
import { taxLineLabel } from '@/lib/pricing/taxes'

export async function POST(request: NextRequest) {
  // Rate limit: 10 requests per minute per IP
  const rateLimited = rateLimit(request, 'square-checkout', { windowMs: 60_000, max: 10 })
  if (rateLimited) return rateLimited

  // Origin validation — platform hosts, localhost, or a tenant's custom domain
  const supabase = createAdminClient()
  const origin = request.headers.get('origin')
  if (!(await isAllowedBookingOrigin(origin, supabase))) {
    console.error('[square-checkout] Blocked origin:', origin)
    return NextResponse.json({ error: `Forbidden: origin ${origin} not allowed` }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const data = body as Record<string, unknown>

  const carId = Number(data.car_id)
  const tenantId = String(data.tenant_id || '')
  const startDate = String(data.start_date || '')
  const endDate = String(data.end_date || '')
  const customerName = String(data.customer_name || '').trim().slice(0, 200)
  const customerEmail = String(data.customer_email || '').trim().slice(0, 200)
  const customerPhone = typeof data.customer_phone === 'string' ? data.customer_phone.trim().slice(0, 50) : null
  // The language the renter booked in: their emails follow it
  const lang = data.lang === 'es' ? 'es' : 'en'

  if (!carId || !tenantId || !startDate || !endDate || !customerName || !customerEmail) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }
  if (!isValidPhone(customerPhone)) {
    return NextResponse.json({ error: 'Enter a phone number so the company can reach you.' }, { status: 400 })
  }

  // Fetch car
  const { data: car } = await supabase
    .from('cars')
    .select('id, make, model, daily_rate, weekly_rate, monthly_rate, min_days, tenant_id, image_url')
    .eq('id', carId)
    .eq('tenant_id', tenantId)
    .eq('is_sample', false)
    .eq('hide_from_site', false)
    .single()

  if (!car || !car.daily_rate) {
    return NextResponse.json({ error: 'Vehicle not found or pricing not set' }, { status: 404 })
  }

  // Fetch tenant with Square credentials
  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, brand_name, slug, plan, square_merchant_id, square_access_token, square_refresh_token, square_token_expires_at, square_location_id, card_surcharge_rate, pickup_locations')
    .eq('id', tenantId)
    .single()

  if (!tenant?.square_merchant_id || !tenant?.square_access_token || !tenant?.square_location_id) {
    return NextResponse.json({ error: 'Square payments are not configured for this operator' }, { status: 400 })
  }

  // Decrypt stored tokens and check if refresh is needed
  let accessToken: string
  try {
    accessToken = decryptSquareToken(tenant.square_access_token)
  } catch {
    return NextResponse.json({ error: 'Square credentials corrupted. Please reconnect.' }, { status: 500 })
  }

  if (tenant.square_token_expires_at && new Date(tenant.square_token_expires_at) <= new Date()) {
    try {
      const decryptedRefresh = decryptSquareToken(tenant.square_refresh_token)
      const refreshed = await refreshSquareToken(decryptedRefresh)
      accessToken = refreshed.access_token
      // Update encrypted tokens in DB
      await supabase.from('tenants').update({
        square_access_token: encryptSquareToken(refreshed.access_token),
        square_refresh_token: encryptSquareToken(refreshed.refresh_token),
        square_token_expires_at: refreshed.expires_at,
      }).eq('id', tenantId)
    } catch (err) {
      console.error('[square-checkout] Token refresh failed:', err)
      return NextResponse.json({ error: 'Square authentication expired. Please reconnect.' }, { status: 401 })
    }
  }

  const prepared = await prepareBooking(supabase, {
    tenantId,
    carId,
    dailyRate: Number(car.daily_rate),
    weeklyRate: car.weekly_rate,
    monthlyRate: car.monthly_rate,
    minDays: car.min_days,
    pickupLocations: tenant.pickup_locations as PickupLocation[] | null,
    surchargeRate: tenant.card_surcharge_rate,
    card: true,
    pickupDate: startDate,
    returnDate: endDate,
    pickupTime: data.pickup_time,
    returnTime: data.return_time,
    pickupLocation: data.pickup_location,
    extras: data.extras,
  })
  if (!prepared.ok) {
    return NextResponse.json({ error: prepared.error }, { status: prepared.status })
  }
  const { days, quote, pickupTime, returnTime, pickupLocation } = prepared.booking
  const validatedExtras = quote.extras
  // Rental + pickup fee + extras as one line; each tax and the surcharge as their own lines
  const subtotalCents = quote.subtotalCents
  const surchargeRate = getCardSurchargeRate(tenant.card_surcharge_rate)
  const surchargeCents = quote.surchargeCents
  const totalCents = quote.totalCents

  const redirectOrigin = request.headers.get('origin') || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const carName = `${car.make} ${car.model}`

  // Insert pending_checkout to preserve booking metadata for the webhook
  const { data: pendingCheckout, error: pcError } = await supabase
    .from('pending_checkouts')
    .insert({
      tenant_id: tenantId,
      car_id: carId,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      pickup_date: startDate,
      return_date: endDate,
      pickup_time: pickupTime,
      return_time: returnTime,
      pickup_location: pickupLocation,
      total_amount: totalCents / 100,
      tax_amount: quote.taxCents > 0 ? quote.taxCents / 100 : null,
      tax_lines: quote.taxLines.length > 0 ? quote.taxLines : null,
      extras: validatedExtras.length > 0 ? validatedExtras : null,
      lang,
    })
    .select('id')
    .single()

  if (pcError || !pendingCheckout) {
    console.error('[square-checkout] Failed to create pending checkout:', pcError?.message)
    return NextResponse.json({ error: 'Failed to prepare checkout' }, { status: 500 })
  }

  try {
    console.log('[square-checkout] Creating payment link:', { carName, days, totalCents, locationId: tenant.square_location_id, pendingCheckoutId: pendingCheckout.id })
    const client = getSquareClient(accessToken)
    const idempotencyKey = crypto.randomUUID()

    const orderLineItems = [
      {
        name: `${carName} — ${days}-day rental`,
        quantity: '1',
        basePriceMoney: {
          amount: BigInt(subtotalCents),
          currency: Currency.Usd,
        },
      },
      ...quote.taxLines.map((t) => ({
        name: taxLineLabel(t),
        quantity: '1',
        basePriceMoney: {
          amount: BigInt(Math.round(t.amount * 100)),
          currency: Currency.Usd,
        },
      })),
      ...(surchargeCents > 0
        ? [{
            name: `Card payment surcharge (${(surchargeRate * 100).toFixed(2).replace(/\.?0+$/, '')}%)`,
            quantity: '1',
            basePriceMoney: {
              amount: BigInt(surchargeCents),
              currency: Currency.Usd,
            },
          }]
        : []),
    ]

    const result = await client.checkout.paymentLinks.create({
      idempotencyKey,
      order: {
        locationId: tenant.square_location_id,
        lineItems: orderLineItems,
      },
      checkoutOptions: {
        redirectUrl: `${redirectOrigin}/sites/${tenant.slug}/booking-confirmation?paid=1&car=${encodeURIComponent(`${car.make} ${car.model}`)}`,
        askForShippingAddress: false,
      },
      prePopulatedData: {
        buyerEmail: customerEmail,
      },
    })

    const paymentLink = result.paymentLink
    if (!paymentLink?.url) {
      console.error('[square-checkout] No payment link URL in response:', JSON.stringify(result))
      return NextResponse.json({ error: 'Failed to create payment link' }, { status: 500 })
    }

    // Store the Square order ID so the webhook can look up this pending checkout
    const orderId = paymentLink.orderId || paymentLink.id
    if (orderId) {
      await supabase
        .from('pending_checkouts')
        .update({ square_order_id: orderId })
        .eq('id', pendingCheckout.id)
    }

    console.log('[square-checkout] Payment link created:', paymentLink.url, 'orderId:', orderId)
    return NextResponse.json({ url: paymentLink.url })
  } catch (err: unknown) {
    console.error('[square-checkout] Payment link creation failed:', err)
    // Extract Square API error details
    const errObj = err as { errors?: Array<{ category?: string; code?: string; detail?: string }> }
    if (errObj.errors?.length) {
      console.error('[square-checkout] Square API errors:', JSON.stringify(errObj.errors))
    }
    // Square's own wording is for developers; the renter gets a plain message.
    return NextResponse.json({ error: 'Online payment is not available right now. Please try again, or choose pay at pickup.' }, { status: 500 })
  }
}
