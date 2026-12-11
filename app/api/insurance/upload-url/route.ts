/**
 * POST /api/insurance/upload-url  { token, contentType, size }
 * Gives the renter a one-time signed URL to upload their insurance card photo
 * straight to the private bucket (keeps large phone photos out of the function).
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { rateLimit } from '@/lib/rate-limit'
import { loadInsuranceReservation } from '@/lib/insurance/load'
import {
  INSURANCE_BUCKET,
  INSURANCE_CARD_MAX_BYTES,
  INSURANCE_CARD_TYPES,
  insuranceCardPath,
} from '@/lib/insurance/renter-insurance'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'insurance-upload', { windowMs: 60_000, max: 10 })
  if (limited) return limited

  const body = await request.json().catch(() => null)
  const token = typeof body?.token === 'string' ? body.token : ''
  const contentType = typeof body?.contentType === 'string' ? body.contentType : ''
  const size = typeof body?.size === 'number' ? body.size : 0

  if (!(INSURANCE_CARD_TYPES as readonly string[]).includes(contentType)) {
    return NextResponse.json({ error: 'unsupported_type' }, { status: 400 })
  }
  if (size <= 0 || size > INSURANCE_CARD_MAX_BYTES) {
    return NextResponse.json({ error: 'too_large' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const { reservation, open } = await loadInsuranceReservation(supabase, token)
  if (!reservation) return NextResponse.json({ error: 'invalid_link' }, { status: 404 })
  if (!open) return NextResponse.json({ error: 'closed' }, { status: 409 })

  const path = insuranceCardPath(reservation.tenant_id, reservation.id)
  const { data, error } = await supabase.storage.from(INSURANCE_BUCKET).createSignedUploadUrl(path, { upsert: true })
  if (error || !data) {
    console.error('[insurance/upload-url]', error?.message)
    return NextResponse.json({ error: 'upload_failed' }, { status: 500 })
  }
  return NextResponse.json({ path: data.path, uploadToken: data.token })
}
