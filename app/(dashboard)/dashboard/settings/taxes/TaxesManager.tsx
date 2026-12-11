'use client'

import { useMemo, useState, useTransition } from 'react'
import { createTax, updateTax, setTaxActive, deleteTax } from './actions'
import { useDashboard } from '@/components/dashboard/DashboardContext'
import { computeTaxes, describeTax, taxLineLabel, type BookingTax, type TaxCalcType, type TaxScope } from '@/lib/pricing/taxes'
import type { TaxSetting } from '@/lib/supabase/types'

interface Props {
  taxes: TaxSetting[]
}

interface FormState {
  name: string
  calc_type: TaxCalcType
  value: string
  max_days: string
  applies_to: TaxScope
  charge_on_bookings: boolean
}

const EMPTY_FORM: FormState = {
  name: '',
  calc_type: 'percent',
  value: '',
  max_days: '',
  applies_to: 'all',
  charge_on_bookings: true,
}

const T = {
  en: {
    add: '+ Add tax',
    cancel: 'Cancel',
    newTax: 'New tax or fee',
    name: 'Name *',
    namePh: 'e.g. Florida Sales Tax',
    type: 'Type',
    percent: 'Percentage of the price',
    perDay: 'Fixed amount per day',
    flat: 'Fixed amount per rental',
    rate: 'Rate (%)',
    amount: 'Amount ($)',
    maxDays: 'Max days (optional)',
    maxDaysPh: 'e.g. 30',
    appliesTo: 'Applies to',
    all: 'Whole booking (rental, delivery, extras and fees)',
    rental: 'Rental days only',
    service: 'Delivery / pickup fee only',
    addon: 'Extras only',
    charge: 'Charge on bookings',
    chargeHelp: 'Add it to the price on your site, card payments, the agreement and new bookings. When off, it is only used for the estimate in Finance > Taxes.',
    create: 'Create',
    creating: 'Saving...',
    save: 'Save',
    edit: 'Edit',
    del: 'Delete',
    confirm: 'Delete?',
    yes: 'Yes',
    no: 'No',
    enable: 'Turn on',
    disable: 'Turn off',
    off: 'Off',
    charged: 'Charged on bookings',
    estimateOnly: 'Estimate only',
    empty: 'No taxes yet.',
    emptyHelp: 'Add sales tax, a rental surcharge or any other tax you must collect.',
    created: 'Tax saved.',
    updated: 'Tax updated.',
    deleted: 'Tax deleted.',
    example: 'Example: 3-day rental at $100/day with a $50 delivery fee',
    exampleTax: 'Taxes',
    exampleNone: 'No taxes are charged on bookings right now.',
    valueErr: 'Enter an amount greater than 0.',
  },
  es: {
    add: '+ Agregar impuesto',
    cancel: 'Cancelar',
    newTax: 'Nuevo impuesto o cargo',
    name: 'Nombre *',
    namePh: 'ej. Florida Sales Tax',
    type: 'Tipo',
    percent: 'Porcentaje del precio',
    perDay: 'Monto fijo por día',
    flat: 'Monto fijo por reserva',
    rate: 'Tasa (%)',
    amount: 'Monto ($)',
    maxDays: 'Máximo de días (opcional)',
    maxDaysPh: 'ej. 30',
    appliesTo: 'Se aplica a',
    all: 'Toda la reserva (renta, entrega, extras y cargos)',
    rental: 'Solo los días de renta',
    service: 'Solo el cargo de entrega / recogida',
    addon: 'Solo los extras',
    charge: 'Cobrar en las reservas',
    chargeHelp: 'Se suma al precio en tu sitio, en el cobro con tarjeta, en el contrato y en las reservas nuevas. Si está apagado, solo se usa para la estimación en Finanzas > Impuestos.',
    create: 'Crear',
    creating: 'Guardando...',
    save: 'Guardar',
    edit: 'Editar',
    del: 'Borrar',
    confirm: '¿Borrar?',
    yes: 'Sí',
    no: 'No',
    enable: 'Activar',
    disable: 'Desactivar',
    off: 'Apagado',
    charged: 'Se cobra en las reservas',
    estimateOnly: 'Solo estimación',
    empty: 'Todavía no hay impuestos.',
    emptyHelp: 'Agrega el sales tax, un recargo por renta o cualquier otro impuesto que debas cobrar.',
    created: 'Impuesto guardado.',
    updated: 'Impuesto actualizado.',
    deleted: 'Impuesto borrado.',
    example: 'Ejemplo: renta de 3 días a $100/día con $50 de entrega',
    exampleTax: 'Impuestos',
    exampleNone: 'Por ahora no se cobra ningún impuesto en las reservas.',
    valueErr: 'Pon un monto mayor que 0.',
  },
} as const

const INPUT = 'w-full bg-white/5 border border-white/5 rounded-xl py-2.5 px-4 text-sm text-white outline-none focus:ring-1 focus:ring-amber-400/30'
const LABEL = 'text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1'

function toBookingTax(t: TaxSetting): BookingTax {
  return {
    id: t.id,
    name: t.name,
    calc_type: t.calc_type ?? 'percent',
    rate: Number(t.rate) || 0,
    amount: t.amount ?? null,
    max_days: t.max_days ?? null,
    applies_to: (t.applies_to as TaxScope) ?? 'all',
  }
}

function toForm(t: TaxSetting): FormState {
  const calc = t.calc_type ?? 'percent'
  return {
    name: t.name,
    calc_type: calc,
    value: calc === 'percent' ? String(Math.round(Number(t.rate) * 100 * 10000) / 10000) : String(t.amount ?? ''),
    max_days: t.max_days ? String(t.max_days) : '',
    applies_to: (t.applies_to as TaxScope) ?? 'all',
    charge_on_bookings: !!t.charge_on_bookings,
  }
}

function TaxForm({ form, setForm, lang }: { form: FormState; setForm: (f: FormState) => void; lang: 'en' | 'es' }) {
  const t = T[lang]
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="space-y-1">
        <label className={LABEL}>{t.name}</label>
        <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder={t.namePh} className={INPUT} />
      </div>
      <div className="space-y-1">
        <label className={LABEL}>{t.type}</label>
        <select value={form.calc_type} onChange={e => setForm({ ...form, calc_type: e.target.value as TaxCalcType })} className={INPUT}>
          <option value="percent">{t.percent}</option>
          <option value="per_day">{t.perDay}</option>
          <option value="flat">{t.flat}</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className={LABEL}>{form.calc_type === 'percent' ? t.rate : t.amount}</label>
        <input
          type="number"
          step={form.calc_type === 'percent' ? '0.001' : '0.01'}
          min="0"
          value={form.value}
          onChange={e => setForm({ ...form, value: e.target.value })}
          placeholder={form.calc_type === 'percent' ? '6' : '2.00'}
          className={INPUT}
        />
      </div>
      {form.calc_type === 'percent' && (
        <div className="space-y-1">
          <label className={LABEL}>{t.appliesTo}</label>
          <select value={form.applies_to} onChange={e => setForm({ ...form, applies_to: e.target.value as TaxScope })} className={INPUT}>
            <option value="all">{t.all}</option>
            <option value="rental">{t.rental}</option>
            <option value="service">{t.service}</option>
            <option value="addon">{t.addon}</option>
          </select>
        </div>
      )}
      {form.calc_type === 'per_day' && (
        <div className="space-y-1">
          <label className={LABEL}>{t.maxDays}</label>
          <input type="number" step="1" min="1" value={form.max_days} onChange={e => setForm({ ...form, max_days: e.target.value })} placeholder={t.maxDaysPh} className={INPUT} />
        </div>
      )}
      <label className="md:col-span-2 flex items-start gap-3 cursor-pointer select-none pl-1">
        <input
          type="checkbox"
          checked={form.charge_on_bookings}
          onChange={e => setForm({ ...form, charge_on_bookings: e.target.checked })}
          className="mt-1 accent-amber-400"
        />
        <span>
          <span className="text-white text-sm font-bold">{t.charge}</span>
          <span className="block text-white/40 text-xs">{t.chargeHelp}</span>
        </span>
      </label>
    </div>
  )
}

export default function TaxesManager({ taxes }: Props) {
  const { lang } = useDashboard()
  const t = T[lang === 'es' ? 'es' : 'en']
  const l: 'en' | 'es' = lang === 'es' ? 'es' : 'en'
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState('')
  const [msgType, setMsgType] = useState<'ok' | 'err'>('ok')
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<FormState>(EMPTY_FORM)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  function flash(message: string, type: 'ok' | 'err' = 'ok') {
    setMsg(message)
    setMsgType(type)
  }

  function toInput(f: FormState) {
    return {
      name: f.name,
      calc_type: f.calc_type,
      value: parseFloat(f.value),
      max_days: f.max_days ? parseInt(f.max_days, 10) : null,
      applies_to: f.applies_to,
      charge_on_bookings: f.charge_on_bookings,
    }
  }

  function handleCreate() {
    const input = toInput(form)
    if (!(input.value > 0)) { flash(t.valueErr, 'err'); return }
    startTransition(async () => {
      const result = await createTax(input)
      if (result.error) flash(result.error, 'err')
      else { flash(t.created); setShowCreate(false); setForm(EMPTY_FORM) }
    })
  }

  function handleUpdate(id: string) {
    const input = toInput(editForm)
    if (!(input.value > 0)) { flash(t.valueErr, 'err'); return }
    startTransition(async () => {
      const result = await updateTax(id, input)
      if (result.error) flash(result.error, 'err')
      else { flash(t.updated); setEditingId(null) }
    })
  }

  function handleToggle(tax: TaxSetting) {
    startTransition(async () => {
      const result = await setTaxActive(tax.id, !tax.is_active)
      if (result.error) flash(result.error, 'err')
      else flash(t.updated)
    })
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteTax(id)
      if (result.error) flash(result.error, 'err')
      else { flash(t.deleted); setConfirmDelete(null) }
    })
  }

  // Live example with the taxes that are charged on bookings
  const example = useMemo(() => {
    const charged = taxes.filter(x => x.is_active && x.charge_on_bookings).map(toBookingTax)
    return computeTaxes({ rentalCents: 30000, serviceCents: 5000, extrasCents: 0, days: 3 }, charged)
  }, [taxes])

  return (
    <div className="space-y-6">
      {msg && (
        <div className={`p-3 rounded-xl text-sm border ${msgType === 'err' ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'}`}>
          {msg}
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={() => { setShowCreate(!showCreate); setMsg('') }}
          className="bg-white text-black px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-white/90 transition-all"
        >
          {showCreate ? t.cancel : t.add}
        </button>
      </div>

      {showCreate && (
        <div className="glass border border-amber-500/20 rounded-3xl p-6 space-y-4">
          <h3 className="text-white font-bold text-sm">{t.newTax}</h3>
          <TaxForm form={form} setForm={setForm} lang={l} />
          <div className="flex justify-end">
            <button
              onClick={handleCreate}
              disabled={isPending || !form.name.trim() || !form.value}
              className="bg-amber-400 text-black px-8 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-amber-300 transition-all disabled:opacity-40"
            >
              {isPending ? t.creating : t.create}
            </button>
          </div>
        </div>
      )}

      {taxes.length === 0 && !showCreate ? (
        <div className="glass border border-white/10 rounded-3xl p-16 text-center">
          <div className="text-white/20 text-sm mb-2">{t.empty}</div>
          <div className="text-white/10 text-xs">{t.emptyHelp}</div>
        </div>
      ) : (
        <div className="space-y-3">
          {taxes.map(tax => (
            <div
              key={tax.id}
              className={`glass border rounded-2xl p-5 transition-all ${tax.is_active ? 'border-white/10' : 'border-white/5 opacity-50'}`}
            >
              {editingId === tax.id ? (
                <div className="space-y-4">
                  <TaxForm form={editForm} setForm={setEditForm} lang={l} />
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditingId(null)} className="px-4 py-2 rounded-lg bg-white/5 text-white/40 text-xs hover:bg-white/10 transition-colors">
                      {t.cancel}
                    </button>
                    <button
                      onClick={() => handleUpdate(tax.id)}
                      disabled={isPending || !editForm.name.trim() || !editForm.value}
                      className="px-6 py-2 rounded-lg bg-amber-400 text-black text-xs font-bold hover:bg-amber-300 transition-colors disabled:opacity-40"
                    >
                      {isPending ? t.creating : t.save}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white font-bold text-sm truncate">{tax.name}</span>
                      <span className="text-amber-300 text-sm font-mono">{describeTax(toBookingTax(tax), l)}</span>
                      {!tax.is_active ? (
                        <span className="inline-block px-2 py-0.5 text-[9px] font-bold tracking-widest rounded-full uppercase border text-white/30 bg-white/5 border-white/10">{t.off}</span>
                      ) : tax.charge_on_bookings ? (
                        <span className="inline-block px-2 py-0.5 text-[9px] font-bold tracking-widest rounded-full uppercase border text-emerald-300 bg-emerald-500/10 border-emerald-500/20">{t.charged}</span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 text-[9px] font-bold tracking-widest rounded-full uppercase border text-white/40 bg-white/5 border-white/10">{t.estimateOnly}</span>
                      )}
                    </div>
                    {(tax.calc_type ?? 'percent') === 'percent' && (
                      <span className="text-white/40 text-xs mt-1">{t.appliesTo}: {t[(['all', 'rental', 'service', 'addon'] as const).find(x => x === tax.applies_to) ?? 'all']}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => handleToggle(tax)} disabled={isPending} className="px-3 py-1.5 rounded-lg bg-white/5 text-white/60 text-xs hover:bg-white/10 transition-colors disabled:opacity-40">
                      {tax.is_active ? t.disable : t.enable}
                    </button>
                    <button onClick={() => { setEditingId(tax.id); setEditForm(toForm(tax)); setMsg('') }} className="px-3 py-1.5 rounded-lg bg-white/5 text-white/60 text-xs hover:bg-white/10 transition-colors">
                      {t.edit}
                    </button>
                    {confirmDelete === tax.id ? (
                      <>
                        <span className="text-white/50 text-xs">{t.confirm}</span>
                        <button onClick={() => handleDelete(tax.id)} disabled={isPending} className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 text-xs hover:bg-red-500/30 transition-colors disabled:opacity-40">{t.yes}</button>
                        <button onClick={() => setConfirmDelete(null)} className="px-3 py-1.5 rounded-lg bg-white/5 text-white/60 text-xs hover:bg-white/10 transition-colors">{t.no}</button>
                      </>
                    ) : (
                      <button onClick={() => setConfirmDelete(tax.id)} className="px-3 py-1.5 rounded-lg bg-white/5 text-red-300/70 text-xs hover:bg-red-500/10 transition-colors">
                        {t.del}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="glass border border-white/10 rounded-2xl p-5 space-y-2">
        <div className="text-white/50 text-xs">{t.example}</div>
        {example.lines.length === 0 ? (
          <div className="text-white/30 text-sm">{t.exampleNone}</div>
        ) : (
          <div className="space-y-1 text-sm">
            {example.lines.map((line, i) => (
              <div key={i} className="flex justify-between text-white/70">
                <span>{taxLineLabel(line)}</span>
                <span className="font-mono">${line.amount.toFixed(2)}</span>
              </div>
            ))}
            <div className="flex justify-between text-white font-bold border-t border-white/10 pt-1">
              <span>{t.exampleTax}</span>
              <span className="font-mono">${(example.totalCents / 100).toFixed(2)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
