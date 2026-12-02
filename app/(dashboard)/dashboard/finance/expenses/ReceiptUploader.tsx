'use client'

import { useState, useRef, useMemo, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  RECEIPTS_BUCKET,
  RECEIPT_ALLOWED_TYPES,
  RECEIPT_MAX_FILE_SIZE,
  RECEIPT_SIGNED_URL_TTL,
  isPdfReceipt,
} from '@/lib/expenses/receipts'

interface Props {
  path: string | null
  onChange: (path: string | null) => void
  /** Called with paths uploaded this session that were replaced/removed before saving. */
  sessionUploads: React.MutableRefObject<Set<string>>
}

// Receipts live in a private bucket — previews use short-lived signed URLs.
export default function ReceiptUploader({ path, onChange, sessionUploads }: Props) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [signedUrl, setSignedUrl] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    let cancelled = false
    if (!path) {
      setSignedUrl(null)
      return
    }
    supabase.storage
      .from(RECEIPTS_BUCKET)
      .createSignedUrl(path, RECEIPT_SIGNED_URL_TTL)
      .then(({ data, error: urlErr }) => {
        if (cancelled) return
        if (urlErr) setError('Could not load the receipt preview.')
        setSignedUrl(data?.signedUrl ?? null)
      })
    return () => {
      cancelled = true
    }
  }, [path, supabase])

  // Only files uploaded while the modal is open are safe to delete here; a
  // saved receipt is removed when the expense itself is saved/deleted.
  async function discardIfSessionUpload(target: string | null) {
    if (!target || !sessionUploads.current.has(target)) return
    sessionUploads.current.delete(target)
    await supabase.storage.from(RECEIPTS_BUCKET).remove([target])
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError(null)

    if (!RECEIPT_ALLOWED_TYPES.includes(file.type)) {
      setError('Only images (JPEG, PNG, WebP, HEIC) or PDF are allowed.')
      return
    }
    if (file.size > RECEIPT_MAX_FILE_SIZE) {
      setError('File must be under 10MB.')
      return
    }

    setUploading(true)
    const previousPath = path
    try {
      const { data: tenantId, error: tenantErr } = await supabase.rpc('current_tenant_id')
      if (tenantErr || !tenantId) {
        setError('Your session expired. Please refresh and sign in again.')
        return
      }

      const ext = file.name.split('.').pop()?.toLowerCase() || (file.type === 'application/pdf' ? 'pdf' : 'jpg')
      const newPath = `${tenantId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

      const { error: upErr } = await supabase.storage
        .from(RECEIPTS_BUCKET)
        .upload(newPath, file, { contentType: file.type, upsert: false })
      if (upErr) {
        setError(upErr.message)
        return
      }

      sessionUploads.current.add(newPath)
      await discardIfSessionUpload(previousPath)
      onChange(newPath)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function handleRemove() {
    await discardIfSessionUpload(path)
    onChange(null)
  }

  return (
    <div className="space-y-1">
      <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest">Receipt / Ticket (Optional)</label>
      <input
        ref={inputRef}
        type="file"
        accept={RECEIPT_ALLOWED_TYPES.join(',')}
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {path ? (
        <div className="flex items-center gap-3">
          <a
            href={signedUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="relative w-28 aspect-[4/3] rounded-xl overflow-hidden border border-white/10 bg-white/5 flex items-center justify-center"
          >
            {isPdfReceipt(path) ? (
              <span className="text-white/60 text-xs font-bold">PDF</span>
            ) : signedUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={signedUrl} alt="Receipt" className="w-full h-full object-cover" />
            ) : (
              <span className="text-white/40 text-[11px]">Loading…</span>
            )}
          </a>
          <div className="flex flex-col gap-1 text-xs">
            {signedUrl && (
              <a href={signedUrl} target="_blank" rel="noopener noreferrer" className="text-white/70 hover:text-white font-semibold">
                Open
              </a>
            )}
            <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="text-left text-white/60 hover:text-white font-semibold disabled:opacity-50">
              {uploading ? 'Uploading…' : 'Replace'}
            </button>
            <button type="button" onClick={handleRemove} className="text-left text-white/45 hover:text-red-400 font-semibold">
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => !uploading && inputRef.current?.click()}
          className="border-2 border-dashed border-white/10 hover:border-white/20 rounded-xl p-4 w-full flex items-center justify-center text-center cursor-pointer transition-colors"
        >
          <p className="text-white/40 text-xs">{uploading ? 'Uploading…' : 'Upload photo or PDF of the receipt'}</p>
        </div>
      )}
      {error && <p className="text-red-400 text-xs">{error}</p>}
    </div>
  )
}
