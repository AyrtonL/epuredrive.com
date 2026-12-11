'use client'

import { useState, useTransition } from 'react'
import { saveAgreementSettings } from './actions'
import AgreementPreviewModal from './AgreementPreviewModal'
import type { DashLang } from '@/lib/i18n/dashboard'

interface Props {
  tenant: {
    name?: string | null
    brand_name?: string | null
    plan?: string | null
    logo_url?: string | null
    primary_color?: string | null
    company_address?: string | null
    company_phone?: string | null
    agreement_clauses?: string | null
  } | null
  lang?: DashLang
}

const TEXT = {
  en: {
    guideTitle: 'How the rental agreement works',
    guideIntro:
      'Every account comes with a ready-to-sign rental agreement (21 standard clauses under Florida law). You do not need to upload anything: fill in your details below, add your own rules if you want, and send it from each booking.',
    steps: [
      ['Fill in your details', 'Add your company address and phone. They go at the top of every agreement.'],
      ['Add your own rules (optional)', 'Deposit, miles per day, smoking, pets, tolls. They go after the standard clauses.'],
      ['Send it from the booking', 'Open the booking in Bookings and press Send Agreement in the Agreement part. The customer needs an email on the booking.'],
      ['The customer signs on their phone', 'They get an email with a link, add their license and insurance, and sign with their finger. The signed PDF is saved in the booking.'],
      ['Close it out on return', 'When the car comes back, close the agreement from the booking. The customer gets the final copy by email.'],
    ],
    preview: 'See the agreement',
    previewHint: 'Shows it with your details, as the customer will see it.',
    floridaNote:
      'The standard clauses follow Florida law. If you rent in another state, check them with a lawyer and add what changes in your own rules.',
    companyTitle: 'Your company details',
    companyHint: 'Shown at the top of every agreement.',
    address: 'Company address',
    addressPlaceholder: 'e.g. 123 Main St\nMiami, Florida 33101',
    phone: 'Company phone',
    phonePlaceholder: 'e.g. (786) 555-0100',
    clausesTitle: 'Your own rules',
    clausesHint:
      'Added after the standard clauses in every agreement. Use it for your deposit, mileage, tolls, smoking, pets or anything specific to your business.',
    clauses: 'Extra clauses',
    clausesPlaceholder:
      'e.g.\n22. SECURITY DEPOSIT. A $500 deposit is held on your card and released within 5 business days after return.\n23. MILEAGE. 200 miles per day are included. Extra miles cost $0.25 each.',
    clausesFormat: 'Plain text. One clause per line or paragraph.',
    ownTitle: 'Have your own contract?',
    ownBody:
      'For now every account uses the standard agreement plus your own rules above. If you need your exact contract, write to support and we will look at it with you.',
    saved: 'Agreement saved.',
    saving: 'Saving…',
    save: 'Save',
  },
  es: {
    guideTitle: 'Cómo funciona el contrato de alquiler',
    guideIntro:
      'Cada cuenta ya trae un contrato de alquiler listo para firmar (21 cláusulas estándar bajo la ley de Florida). No tienes que subir nada: completa tus datos abajo, agrega tus propias reglas si quieres, y envíalo desde cada reserva.',
    steps: [
      ['Completa tus datos', 'Agrega la dirección y el teléfono de tu empresa. Van arriba en cada contrato.'],
      ['Agrega tus reglas (opcional)', 'Depósito, millas por día, fumar, mascotas, peajes. Van después de las cláusulas estándar.'],
      ['Envíalo desde la reserva', 'Abre la reserva en Reservas y toca Send Agreement en la parte del contrato. La reserva necesita el email del cliente.'],
      ['El cliente firma en su celular', 'Le llega un email con un enlace, carga su licencia y su seguro, y firma con el dedo. El PDF firmado queda guardado en la reserva.'],
      ['Ciérralo cuando devuelve el auto', 'Cuando vuelve el auto, cierra el contrato desde la reserva. El cliente recibe la copia final por email.'],
    ],
    preview: 'Ver el contrato',
    previewHint: 'Lo muestra con tus datos, como lo verá el cliente.',
    floridaNote:
      'Las cláusulas estándar siguen la ley de Florida. Si alquilas en otro estado, revísalas con un abogado y agrega lo que cambie en tus propias reglas.',
    companyTitle: 'Datos de tu empresa',
    companyHint: 'Se muestran arriba en cada contrato.',
    address: 'Dirección de la empresa',
    addressPlaceholder: 'Ej.: 123 Main St\nMiami, Florida 33101',
    phone: 'Teléfono de la empresa',
    phonePlaceholder: 'Ej.: (786) 555-0100',
    clausesTitle: 'Tus propias reglas',
    clausesHint:
      'Se agregan después de las cláusulas estándar en cada contrato. Úsalo para el depósito, las millas, los peajes, fumar, mascotas o lo que sea propio de tu negocio.',
    clauses: 'Cláusulas adicionales',
    clausesPlaceholder:
      'Ej.:\n22. DEPÓSITO. Se retienen $500 en tu tarjeta y se liberan dentro de 5 días hábiles después de la devolución.\n23. MILLAS. Incluye 200 millas por día. Cada milla extra cuesta $0.25.',
    clausesFormat: 'Texto simple. Una cláusula por línea o párrafo.',
    ownTitle: '¿Tienes tu propio contrato?',
    ownBody:
      'Por ahora todas las cuentas usan el contrato estándar más tus propias reglas de arriba. Si necesitas tu contrato exacto, escríbenos a soporte y lo vemos contigo.',
    saved: 'Contrato guardado.',
    saving: 'Guardando…',
    save: 'Guardar',
  },
}

export default function AgreementSettings({ tenant, lang = 'en' }: Props) {
  const t = TEXT[lang]
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState('')
  const [companyAddress, setCompanyAddress] = useState(tenant?.company_address || '')
  const [companyPhone, setCompanyPhone] = useState(tenant?.company_phone || '')
  const [clauses, setClauses] = useState(tenant?.agreement_clauses || '')
  const [previewOpen, setPreviewOpen] = useState(false)

  const inputCls = 'w-full bg-white/5 border border-white/5 rounded-2xl py-3 px-4 text-sm focus:ring-1 focus:ring-white/20 text-white outline-none transition-all'
  const labelCls = 'text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMsg('')
    startTransition(async () => {
      const result = await saveAgreementSettings({
        company_address: companyAddress.trim() || null,
        company_phone: companyPhone.trim() || null,
        agreement_clauses: clauses.trim() || null,
      })
      if (result.error) setMsg('Error: ' + result.error)
      else setMsg(t.saved)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* How it works */}
      <div className="glass border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-xl">
            <h3 className="text-white font-bold text-base">{t.guideTitle}</h3>
            <p className="text-white/50 text-sm mt-1.5 leading-relaxed">{t.guideIntro}</p>
          </div>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="w-full sm:w-auto bg-white text-black hover:bg-white/90 px-5 py-2.5 rounded-xl text-sm font-bold transition-all"
            >
              {t.preview}
            </button>
            <p className="text-[11px] text-white/35 mt-1.5 sm:max-w-[12rem]">{t.previewHint}</p>
          </div>
        </div>
        <ol className="space-y-3">
          {t.steps.map(([title, body], i) => (
            <li key={title} className="flex gap-3">
              <span className="w-6 h-6 rounded-full bg-white/10 text-white/80 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {i + 1}
              </span>
              <div>
                <div className="text-white text-sm font-semibold">{title}</div>
                <div className="text-white/45 text-sm leading-relaxed">{body}</div>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-xs text-amber-300/80 bg-amber-500/[0.06] border border-amber-500/15 rounded-xl px-4 py-3">{t.floridaNote}</p>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl text-sm border ${msg.startsWith('Error') ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'}`}>
          {msg}
        </div>
      )}

      {/* Company Info */}
      <div className="glass border border-white/10 rounded-3xl p-6 space-y-5">
        <div>
          <h3 className="text-white font-bold text-sm uppercase tracking-widest opacity-50">{t.companyTitle}</h3>
          <p className="text-white/30 text-xs mt-1">{t.companyHint}</p>
        </div>

        <div className="space-y-1">
          <label className={labelCls}>{t.address}</label>
          <textarea
            value={companyAddress}
            onChange={e => setCompanyAddress(e.target.value)}
            placeholder={t.addressPlaceholder}
            rows={3}
            className={`${inputCls} resize-none`}
          />
        </div>

        <div className="space-y-1">
          <label className={labelCls}>{t.phone}</label>
          <input
            type="text"
            value={companyPhone}
            onChange={e => setCompanyPhone(e.target.value)}
            placeholder={t.phonePlaceholder}
            className={inputCls}
          />
        </div>
      </div>

      {/* Custom Clauses */}
      <div className="glass border border-white/10 rounded-3xl p-6 space-y-5">
        <div>
          <h3 className="text-white font-bold text-sm uppercase tracking-widest opacity-50">{t.clausesTitle}</h3>
          <p className="text-white/30 text-xs mt-1">{t.clausesHint}</p>
        </div>
        <div className="space-y-1">
          <label className={labelCls}>{t.clauses}</label>
          <textarea
            value={clauses}
            onChange={e => setClauses(e.target.value)}
            placeholder={t.clausesPlaceholder}
            rows={8}
            className={`${inputCls} resize-none font-mono text-xs`}
          />
          <p className="text-[10px] text-white/20 pl-1">{t.clausesFormat}</p>
        </div>
      </div>

      {/* Own contract */}
      <div className="border border-white/[0.06] rounded-3xl p-6">
        <h3 className="text-white/80 font-bold text-sm">{t.ownTitle}</h3>
        <p className="text-white/40 text-sm mt-1 leading-relaxed">{t.ownBody}</p>
      </div>

      <div className="flex flex-col-reverse sm:flex-row justify-end gap-3">
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white px-6 py-3.5 rounded-2xl text-sm font-bold transition-all"
        >
          {t.preview}
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="bg-white text-black hover:bg-white/90 px-8 py-3.5 rounded-2xl text-sm font-bold shadow-xl shadow-white/5 transition-all disabled:opacity-50"
        >
          {isPending ? t.saving : t.save}
        </button>
      </div>

      <AgreementPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        tenant={{
          name: tenant?.name || null,
          brand_name: tenant?.brand_name || null,
          logo_url: tenant?.logo_url || null,
          primary_color: tenant?.primary_color || null,
          company_address: companyAddress.trim() || null,
          company_phone: companyPhone.trim() || null,
          agreement_clauses: clauses.trim() || null,
        }}
      />
    </form>
  )
}
