export const RENTAL_PHOTOS_BUCKET = 'rental-photos'
export const RENTAL_PHOTO_MAX_FILE_SIZE = 15 * 1024 * 1024 // 15MB, matches bucket limit
export const RENTAL_PHOTO_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
export const RENTAL_PHOTO_SIGNED_URL_TTL = 60 * 60 // 1 hour
export const RENTAL_PHOTOS_PER_KIND = 24

export type RentalPhotoKind = 'pickup' | 'return'

/** <tenant_id>/<reservation_id>/<kind>-<time>-<rand>.<ext> — the bucket policy checks the first folder. */
export function rentalPhotoPath(tenantId: string, reservationId: string, kind: RentalPhotoKind, fileName: string, now = Date.now()): string {
  const raw = fileName.includes('.') ? (fileName.split('.').pop() ?? '').toLowerCase() : ''
  const ext = /^[a-z0-9]{2,5}$/.test(raw) ? raw : 'jpg'
  const rand = Math.random().toString(36).slice(2, 8)
  return `${tenantId}/${reservationId}/${kind}-${now}-${rand}.${ext}`
}

/** Why a file can't be uploaded, or null when it's fine. */
export function rentalPhotoFileError(file: { type: string; size: number }): string | null {
  if (!RENTAL_PHOTO_ALLOWED_TYPES.includes(file.type)) return 'Only photos (JPEG, PNG, WebP, HEIC) are allowed.'
  if (file.size > RENTAL_PHOTO_MAX_FILE_SIZE) return 'Each photo must be under 15MB.'
  return null
}
