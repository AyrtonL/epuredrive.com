'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  RENTAL_PHOTOS_BUCKET,
  RENTAL_PHOTO_ALLOWED_TYPES,
  RENTAL_PHOTO_SIGNED_URL_TTL,
  RENTAL_PHOTOS_PER_KIND,
  rentalPhotoFileError,
  rentalPhotoPath,
  type RentalPhotoKind,
} from '@/lib/rentals/photos'

interface Photo {
  id: string
  path: string
  created_at: string
  url: string | null
}

interface Props {
  /** Null while the booking hasn't been saved yet. */
  reservationId: string | null
  kind: RentalPhotoKind
}

// Photos of the car at pickup or return. Each upload is saved right away
// (bucket + reservation_photos row), so it doesn't wait for "Save Changes".
export default function RentalPhotos({ reservationId, kind }: Props) {
  const supabase = useMemo(() => createClient(), [])
  const inputRef = useRef<HTMLInputElement>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const label = kind === 'pickup' ? 'Pickup photos' : 'Return photos'

  const load = useCallback(async () => {
    if (!reservationId) {
      setPhotos([])
      return
    }
    setLoading(true)
    const { data, error: qErr } = await supabase
      .from('reservation_photos')
      .select('id, path, created_at')
      .eq('reservation_id', reservationId)
      .eq('kind', kind)
      .order('created_at', { ascending: true })
    if (qErr) {
      setError('Could not load the photos.')
      setLoading(false)
      return
    }
    const rows = data ?? []
    let urls: Record<string, string> = {}
    if (rows.length) {
      const { data: signed } = await supabase.storage
        .from(RENTAL_PHOTOS_BUCKET)
        .createSignedUrls(rows.map((r) => r.path), RENTAL_PHOTO_SIGNED_URL_TTL)
      urls = Object.fromEntries((signed ?? []).filter((s) => s.path && s.signedUrl).map((s) => [s.path as string, s.signedUrl as string]))
    }
    setPhotos(rows.map((r) => ({ ...r, url: urls[r.path] ?? null })))
    setLoading(false)
  }, [reservationId, kind, supabase])

  useEffect(() => {
    setError(null)
    load()
  }, [load])

  async function handleFiles(list: FileList | null) {
    if (!list || !reservationId) return
    setError(null)
    const files = Array.from(list)
    const room = RENTAL_PHOTOS_PER_KIND - photos.length
    if (files.length > room) {
      setError(`You can keep up to ${RENTAL_PHOTOS_PER_KIND} ${kind} photos per booking.`)
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    for (const f of files) {
      const err = rentalPhotoFileError(f)
      if (err) {
        setError(err)
        if (inputRef.current) inputRef.current.value = ''
        return
      }
    }

    const { data: tenantId, error: tenantErr } = await supabase.rpc('current_tenant_id')
    if (tenantErr || !tenantId) {
      setError('Your session expired. Please refresh and sign in again.')
      return
    }
    const { data: auth } = await supabase.auth.getUser()

    setUploading(files.length)
    let failed = 0
    for (const file of files) {
      const path = rentalPhotoPath(String(tenantId), reservationId, kind, file.name)
      const { error: upErr } = await supabase.storage
        .from(RENTAL_PHOTOS_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false })
      if (upErr) {
        failed++
      } else {
        const { error: insErr } = await supabase.from('reservation_photos').insert({
          tenant_id: tenantId,
          reservation_id: reservationId,
          kind,
          path,
          created_by: auth.user?.id ?? null,
        })
        if (insErr) {
          failed++
          await supabase.storage.from(RENTAL_PHOTOS_BUCKET).remove([path])
        }
      }
      setUploading((n) => n - 1)
    }
    if (failed) setError(failed === 1 ? 'One photo could not be uploaded.' : `${failed} photos could not be uploaded.`)
    if (inputRef.current) inputRef.current.value = ''
    await load()
  }

  async function handleDelete(photo: Photo) {
    if (!window.confirm('Delete this photo? This cannot be undone.')) return
    setError(null)
    const { error: delErr } = await supabase.from('reservation_photos').delete().eq('id', photo.id)
    if (delErr) {
      setError('Could not delete the photo.')
      return
    }
    await supabase.storage.from(RENTAL_PHOTOS_BUCKET).remove([photo.path])
    setPhotos((list) => list.filter((p) => p.id !== photo.id))
  }

  if (!reservationId) {
    return (
      <div className="space-y-1">
        <p className="text-[11px] font-bold text-white/50 uppercase tracking-widest">{label}</p>
        <p className="text-white/40 text-xs">Save the booking first, then you can add photos.</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold text-white/50 uppercase tracking-widest">
          {label}
          {photos.length > 0 && <span className="text-white/35"> · {photos.length}</span>}
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading > 0 || photos.length >= RENTAL_PHOTOS_PER_KIND}
          className="text-xs font-semibold text-white/70 hover:text-white disabled:opacity-40"
        >
          {uploading > 0 ? `Uploading ${uploading}…` : '+ Add photos'}
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={RENTAL_PHOTO_ALLOWED_TYPES.join(',')}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {loading && photos.length === 0 ? (
        <p className="text-white/40 text-xs">Loading…</p>
      ) : photos.length === 0 ? (
        <div
          onClick={() => uploading === 0 && inputRef.current?.click()}
          className="border-2 border-dashed border-white/10 hover:border-white/20 rounded-xl p-4 text-center cursor-pointer transition-colors"
        >
          <p className="text-white/40 text-xs">
            {kind === 'pickup' ? 'Take or upload photos of the car at handoff' : 'Take or upload photos of the car when it comes back'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {photos.map((p) => (
            <div key={p.id} className="relative group aspect-[4/3] rounded-lg overflow-hidden border border-white/10 bg-white/5">
              {p.url ? (
                <a href={p.url} target="_blank" rel="noopener noreferrer" title={new Date(p.created_at).toLocaleString()}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={label} className="w-full h-full object-cover" />
                </a>
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-white/40 text-[10px]">No preview</span>
              )}
              <button
                type="button"
                onClick={() => handleDelete(p)}
                aria-label="Delete photo"
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white/80 hover:text-red-400 text-xs opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="text-red-400 text-xs">{error}</p>}
    </div>
  )
}
