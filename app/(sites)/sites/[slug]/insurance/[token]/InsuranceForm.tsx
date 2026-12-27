'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  INSURANCE_BUCKET,
  INSURANCE_CARD_MAX_BYTES,
  INSURANCE_CARD_TYPES,
  coversRental,
} from '@/lib/insurance/shared'

export type InsuranceLang = 'en' | 'es'

const COPY = {
  en: {
    title: 'Your car insurance',
    intro: (name: string, company: string, car: string) =>
      `Hi${name ? ` ${name}` : ''}, ${company} needs your own auto insurance before you pick up${car ? ` the ${car}` : ''}. It takes a minute.`,
    already: 'We already have your insurance on file. Send it again only if something changed.',
    rental: 'Your rental',
    provider: 'Insurance company',
    providerPh: 'e.g. GEICO, Progressive, State Farm',
    policy: 'Policy number',
    expiration: 'Policy expires on',
    card: 'Photo of your insurance card',
    cardHint: 'The card or page that shows your name, policy number and dates. JPG, PNG or WEBP, up to 10 MB.',
    choose: 'Take or choose a photo',
    change: 'Change photo',
    submit: 'Send my insurance',
    sending: 'Sending...',
    doneTitle: 'Thanks, your insurance is in.',
    doneBody: (company: string) => `${company} will review it before pickup.`,
    errors: {
      missing_fields: 'Fill in the insurance company, policy number and expiration date.',
      card_missing: 'Add a photo of your insurance card.',
      unsupported_type: 'The photo has to be a JPG, PNG or WEBP image.',
      too_large: 'The photo is larger than 10 MB. Try a smaller one.',
      expires_early: 'This policy expires before your rental ends. Send the card of your renewed policy.',
      closed: 'This booking no longer accepts changes.',
      invalid_link: 'This link is no longer valid.',
      generic: 'Something went wrong. Please try again.',
    } as Record<string, string>,
    dates: (from: string, to: string) => `${from} to ${to}`,
    modeOwn: 'My own auto insurance',
    modeBonzah: 'Coverage from Bonzah',
    bonzahIntro: 'No auto insurance? You can buy rental coverage from Bonzah, an independent insurance company, on its site at its prices. Then enter the policy number here.',
    bonzahBuy: 'Buy coverage on Bonzah',
    bonzahPolicy: 'Bonzah policy number',
    bonzahSubmit: 'Send my Bonzah policy',
    bonzahMissing: 'Enter your Bonzah policy number.',
    bonzahDoneBody: (company: string) => `${company} will check your Bonzah policy before pickup.`,
  },
  es: {
    title: 'Tu seguro de auto',
    intro: (name: string, company: string, car: string) =>
      `Hola${name ? ` ${name}` : ''}, ${company} necesita tu seguro de auto antes de que recojas${car ? ` el ${car}` : ' el auto'}. Toma un minuto.`,
    already: 'Ya tenemos tu seguro registrado. Envíalo de nuevo solo si algo cambió.',
    rental: 'Tu renta',
    provider: 'Compañía de seguro',
    providerPh: 'Por ejemplo GEICO, Progressive, State Farm',
    policy: 'Número de póliza',
    expiration: 'La póliza vence el',
    card: 'Foto de tu tarjeta del seguro',
    cardHint: 'La tarjeta o página que muestra tu nombre, número de póliza y fechas. JPG, PNG o WEBP, hasta 10 MB.',
    choose: 'Toma o elige una foto',
    change: 'Cambiar foto',
    submit: 'Enviar mi seguro',
    sending: 'Enviando...',
    doneTitle: 'Gracias, ya recibimos tu seguro.',
    doneBody: (company: string) => `${company} lo va a revisar antes de la entrega.`,
    errors: {
      missing_fields: 'Completa la compañía de seguro, el número de póliza y la fecha de vencimiento.',
      card_missing: 'Agrega una foto de tu tarjeta del seguro.',
      unsupported_type: 'La foto tiene que ser JPG, PNG o WEBP.',
      too_large: 'La foto pesa más de 10 MB. Prueba con una más chica.',
      expires_early: 'Esta póliza vence antes de que termine tu renta. Envía la tarjeta de la póliza renovada.',
      closed: 'Esta reserva ya no acepta cambios.',
      invalid_link: 'Este enlace ya no es válido.',
      generic: 'Algo salió mal. Intenta de nuevo.',
    } as Record<string, string>,
    dates: (from: string, to: string) => `${from} al ${to}`,
    modeOwn: 'Mi propio seguro de auto',
    modeBonzah: 'Cobertura de Bonzah',
    bonzahIntro: '¿No tienes seguro de auto? Puedes comprar cobertura de renta con Bonzah, una compañía de seguros independiente, en su sitio y con sus precios. Luego escribe aquí el número de póliza.',
    bonzahBuy: 'Comprar cobertura en Bonzah',
    bonzahPolicy: 'Número de póliza de Bonzah',
    bonzahSubmit: 'Enviar mi póliza de Bonzah',
    bonzahMissing: 'Escribe el número de póliza de Bonzah.',
    bonzahDoneBody: (company: string) => `${company} va a revisar tu póliza de Bonzah antes de la entrega.`,
  },
}

interface Props {
  lang: InsuranceLang
  token: string
  tenantName: string
  tenantLogoUrl: string | null
  accentColor: string
  customerName: string
  carName: string
  pickupDate: string | null
  returnDate: string | null
  initial: { provider: string; policyNumber: string; expirationDate: string }
  alreadySent: boolean
  /** Set when the company offers Bonzah coverage (referral). */
  bonzah: { url: string; policyNumber: string; requested: boolean } | null
}

function formatDate(iso: string | null, lang: InsuranceLang): string {
  if (!iso) return '—'
  return new Date(iso + 'T00:00:00').toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const INPUT =
  'w-full rounded-xl border border-gray-200 p-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-400'
const LABEL = 'block text-xs font-semibold text-gray-600 mb-1.5'

export default function InsuranceForm(props: Props) {
  const { lang, token, tenantName, tenantLogoUrl, accentColor, initial } = props
  const t = COPY[lang]
  const [provider, setProvider] = useState(initial.provider)
  const [policyNumber, setPolicyNumber] = useState(initial.policyNumber)
  const [expirationDate, setExpirationDate] = useState(initial.expirationDate)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const bonzah = props.bonzah
  const [mode, setMode] = useState<'own' | 'bonzah'>(
    bonzah && (bonzah.policyNumber || (bonzah.requested && !props.alreadySent)) ? 'bonzah' : 'own',
  )
  const [bonzahPolicy, setBonzahPolicy] = useState(bonzah?.policyNumber ?? '')

  async function handleBonzahSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!bonzahPolicy.trim()) return setError(t.bonzahMissing)
    setSubmitting(true)
    try {
      const res = await fetch('/api/insurance/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, bonzahPolicyNumber: bonzahPolicy }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'generic')
      setDone(true)
    } catch (err: unknown) {
      const code = err instanceof Error ? err.message : 'generic'
      setError(t.errors[code] ?? t.errors.generic)
    } finally {
      setSubmitting(false)
    }
  }

  const otherLang: InsuranceLang = lang === 'es' ? 'en' : 'es'

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null
    setError(null)
    if (!f) return
    if (!(INSURANCE_CARD_TYPES as readonly string[]).includes(f.type)) return setError(t.errors.unsupported_type)
    if (f.size > INSURANCE_CARD_MAX_BYTES) return setError(t.errors.too_large)
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!provider.trim() || !policyNumber.trim() || !expirationDate) return setError(t.errors.missing_fields)
    if (!file) return setError(t.errors.card_missing)
    if (!coversRental(expirationDate, props.returnDate)) return setError(t.errors.expires_early)

    setSubmitting(true)
    try {
      const urlRes = await fetch('/api/insurance/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, contentType: file.type, size: file.size }),
      })
      const urlData = await urlRes.json().catch(() => ({}))
      if (!urlRes.ok) throw new Error(urlData.error || 'generic')

      const { error: uploadError } = await createClient()
        .storage.from(INSURANCE_BUCKET)
        .uploadToSignedUrl(urlData.path, urlData.uploadToken, file, { contentType: file.type, upsert: true })
      if (uploadError) throw new Error('generic')

      const res = await fetch('/api/insurance/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, provider, policyNumber, expirationDate }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'generic')
      setDone(true)
    } catch (err: unknown) {
      const code = err instanceof Error ? err.message : 'generic'
      setError(t.errors[code] ?? t.errors.generic)
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4" lang={lang}>
        <div className="bg-white rounded-2xl shadow-sm p-8 max-w-sm w-full text-center">
          <p className="text-gray-900 font-semibold">{t.doneTitle}</p>
          <p className="text-gray-500 text-sm mt-2">{mode === 'bonzah' ? t.bonzahDoneBody(tenantName) : t.doneBody(tenantName)}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4 py-12" lang={lang}>
      <div className="bg-white rounded-2xl shadow-sm p-8 max-w-md w-full border-t-4" style={{ borderColor: accentColor }}>
        <div className="flex items-start justify-between gap-4 mb-6">
          {tenantLogoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={tenantLogoUrl} alt={tenantName} className="h-10 object-contain" />
          ) : (
            <span className="text-sm font-bold text-gray-900">{tenantName}</span>
          )}
          <a href={`?lang=${otherLang}`} className="text-xs font-semibold text-gray-500 hover:text-gray-900 shrink-0">
            {otherLang === 'es' ? 'Español' : 'English'}
          </a>
        </div>

        <h1 className="text-xl font-bold text-gray-900 mb-1">{t.title}</h1>
        <p className="text-gray-500 text-sm mb-4">{t.intro(props.customerName.split(' ')[0] || '', tenantName, props.carName)}</p>

        {(props.pickupDate || props.returnDate) && (
          <p className="text-xs text-gray-500 bg-gray-50 rounded-xl px-3 py-2 mb-4">
            <span className="font-semibold text-gray-700">{t.rental}:</span>{' '}
            {t.dates(formatDate(props.pickupDate, lang), formatDate(props.returnDate, lang))}
          </p>
        )}

        {props.alreadySent && <p className="text-xs text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2 mb-4">{t.already}</p>}

        {bonzah && (
          <div className="grid grid-cols-2 gap-2 mb-4" role="radiogroup">
            {(['own', 'bonzah'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => { setMode(m); setError(null) }}
                className={`rounded-xl border p-2.5 text-xs font-semibold ${mode === m ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 text-gray-600 hover:border-gray-400'}`}
              >
                {m === 'own' ? t.modeOwn : t.modeBonzah}
              </button>
            ))}
          </div>
        )}

        {bonzah && mode === 'bonzah' ? (
          <form onSubmit={handleBonzahSubmit} className="space-y-4">
            <p className="text-sm text-gray-600">{t.bonzahIntro}</p>
            <a
              href={bonzah.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center py-3 rounded-xl border border-gray-300 text-gray-900 font-semibold text-sm hover:border-gray-500"
            >
              {t.bonzahBuy}
            </a>
            <div>
              <label htmlFor="ins-bonzah" className={LABEL}>{t.bonzahPolicy}</label>
              <input
                id="ins-bonzah"
                value={bonzahPolicy}
                onChange={(e) => setBonzahPolicy(e.target.value)}
                maxLength={80}
                autoComplete="off"
                className={INPUT}
                disabled={submitting}
              />
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-gray-900 text-white font-semibold text-sm disabled:opacity-50"
            >
              {submitting ? t.sending : t.bonzahSubmit}
            </button>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ins-provider" className={LABEL}>{t.provider}</label>
            <input
              id="ins-provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              maxLength={120}
              placeholder={t.providerPh}
              autoComplete="off"
              className={INPUT}
              disabled={submitting}
            />
          </div>
          <div>
            <label htmlFor="ins-policy" className={LABEL}>{t.policy}</label>
            <input
              id="ins-policy"
              value={policyNumber}
              onChange={(e) => setPolicyNumber(e.target.value)}
              maxLength={80}
              autoComplete="off"
              className={INPUT}
              disabled={submitting}
            />
          </div>
          <div>
            <label htmlFor="ins-exp" className={LABEL}>{t.expiration}</label>
            <input
              id="ins-exp"
              type="date"
              value={expirationDate}
              onChange={(e) => setExpirationDate(e.target.value)}
              className={INPUT}
              disabled={submitting}
            />
          </div>
          <div>
            <span className={LABEL}>{t.card}</span>
            <label className="block cursor-pointer rounded-xl border border-dashed border-gray-300 p-4 text-center hover:border-gray-400">
              {preview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={preview} alt="" className="max-h-48 mx-auto rounded-lg mb-2" />
              ) : null}
              <span className="text-sm font-semibold text-gray-700">{preview ? t.change : t.choose}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onFile}
                className="sr-only"
                disabled={submitting}
              />
            </label>
            <p className="text-[11px] text-gray-400 mt-1.5">{t.cardHint}</p>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gray-900 text-white font-semibold text-sm disabled:opacity-50"
          >
            {submitting ? t.sending : t.submit}
          </button>
        </form>
        )}
      </div>
    </div>
  )
}
