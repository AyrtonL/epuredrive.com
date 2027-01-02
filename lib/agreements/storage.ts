import type { SupabaseClient } from '@supabase/supabase-js'

// The `agreements` bucket is private (Jan 2027): renter and tenant signatures,
// signed PDFs and custom templates are only readable through short-lived
// signed URLs created server-side with the service role.
//
// Rows keep storing the file's original public-style URL
// (…/storage/v1/object/public/agreements/<path>) because that exact string
// is part of the signed agreement's tamper-evidence hash. Never rewrite those
// columns; resolve them to a signed URL only when rendering.

export const AGREEMENTS_BUCKET = 'agreements'
export const AGREEMENT_FILE_TTL = 60 * 60 // 1 hour

const MARKERS = [
  `/storage/v1/object/public/${AGREEMENTS_BUCKET}/`,
  `/storage/v1/object/sign/${AGREEMENTS_BUCKET}/`,
  `/storage/v1/object/${AGREEMENTS_BUCKET}/`,
]

/** Returns the object path inside the agreements bucket, or null if `value` isn't one of ours. */
export function agreementStoragePath(value: string | null | undefined): string | null {
  if (!value) return null
  for (const marker of MARKERS) {
    const i = value.indexOf(marker)
    if (i !== -1) {
      const rest = value.slice(i + marker.length).split('?')[0]
      return rest ? decodeURIComponent(rest) : null
    }
  }
  // Bare path (e.g. "signatures/<tenant>/<file>.png")
  if (!/^https?:\/\//i.test(value) && !value.startsWith('data:')) return value.replace(/^\/+/, '')
  return null
}

/**
 * Turns a stored agreements-bucket URL into a signed URL. Values that don't
 * point into the bucket (data: URLs, other hosts) are returned unchanged.
 * Must be called with the admin (service role) client.
 */
export async function signAgreementFileUrl(
  admin: SupabaseClient,
  value: string | null | undefined,
  ttl: number = AGREEMENT_FILE_TTL,
): Promise<string | null> {
  if (!value) return null
  const path = agreementStoragePath(value)
  if (!path) return value
  const { data, error } = await admin.storage.from(AGREEMENTS_BUCKET).createSignedUrl(path, ttl)
  if (error || !data?.signedUrl) return null
  return data.signedUrl
}
