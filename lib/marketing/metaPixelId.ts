// lib/marketing/metaPixelId.ts
// A tenant's own Meta (Facebook/Instagram) Pixel ID. It is written into the
// public booking site, so only a plain 10–20 digit id is ever accepted
// (the DB check constraint enforces the same pattern).

export const META_PIXEL_ID_PATTERN = /^\d{10,20}$/

export function normalizeMetaPixelId(raw: string | null | undefined): { id: string | null; error: string | null } {
  const value = (raw ?? '').trim()
  if (!value) return { id: null, error: null }
  if (!META_PIXEL_ID_PATTERN.test(value)) {
    return { id: null, error: 'Meta Pixel ID must be the 10–20 digit number from Meta Events Manager.' }
  }
  return { id: value, error: null }
}
