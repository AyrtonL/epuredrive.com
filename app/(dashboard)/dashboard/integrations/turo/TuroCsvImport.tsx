'use client'

import { useState } from 'react'
import Link from 'next/link'
import { parseTuroCsv, TuroCsvError, type TuroTrip } from '@/lib/turo/csv-import'
import { importTuroCsv, type TuroImportResult } from './import-actions'
import type { DashLang } from '@/lib/i18n/dashboard'

const TEXT = {
  en: {
    title: 'Import your past Turo trips',
    body: 'See your Turo history here from day one: earnings, busy days and each car’s numbers. Turo sends the file by email.',
    steps: [
      'On turo.com, open Earnings from your host menu.',
      'Pick the dates (All time works for a first import) and download the CSV.',
      'Open the email from Turo, save the file and choose it here.',
    ],
    choose: 'Choose CSV file',
    reading: 'Reading…',
    tooBig: 'This file is over 10 MB. Pick a shorter date range on Turo.',
    found: (n: number) => `${n} trip${n === 1 ? '' : 's'} found`,
    range: (a: string, b: string) => `From ${a} to ${b}`,
    earnings: 'Turo earnings in the file',
    cancelled: (n: number) => `${n} cancelled trip${n === 1 ? '' : 's'} with no earnings will be left out.`,
    unreadable: (n: number) => `${n} row${n === 1 ? '' : 's'} could not be read and will be left out.`,
    addCars: 'Add Turo cars that aren’t in my fleet yet',
    addCarsHint: 'They stay hidden from your booking site until you set a daily rate and switch them to Active.',
    import: (n: number) => `Import ${n} trip${n === 1 ? '' : 's'}`,
    importing: 'Importing…',
    again: 'Import another file',
    done: (r: TuroImportResult) => {
      const parts = [`${r.imported} trip${r.imported === 1 ? '' : 's'} imported.`]
      if (r.alreadyThere) parts.push(`${r.alreadyThere} were already in your bookings and were left as they are.`)
      if (r.carsCreated) parts.push(`${r.carsCreated} car${r.carsCreated === 1 ? '' : 's'} added to your fleet, hidden until you set a price.`)
      if (r.carsOverLimit) parts.push(`${r.carsOverLimit} car${r.carsOverLimit === 1 ? '' : 's'} not added: your plan’s vehicle limit is reached.`)
      if (r.withoutCar) parts.push(`${r.withoutCar} trip${r.withoutCar === 1 ? ' is' : 's are'} not linked to a car. Open the booking to pick one.`)
      return parts.join(' ')
    },
    viewBookings: 'View bookings',
    notTuro: 'This does not look like Turo’s earnings file. Download it again from Earnings on turo.com.',
  },
  es: {
    title: 'Importa tus viajes pasados de Turo',
    body: 'Mira tu historial de Turo aquí desde el primer día: ganancias, días ocupados y los números de cada auto. Turo te manda el archivo por email.',
    steps: [
      'En turo.com, abre Ganancias (Earnings) desde tu menú de anfitrión.',
      'Elige las fechas (para la primera vez, todo el historial) y descarga el CSV.',
      'Abre el email de Turo, guarda el archivo y elígelo aquí.',
    ],
    choose: 'Elegir archivo CSV',
    reading: 'Leyendo…',
    tooBig: 'El archivo pesa más de 10 MB. Elige menos fechas en Turo.',
    found: (n: number) => `${n} viaje${n === 1 ? '' : 's'} encontrado${n === 1 ? '' : 's'}`,
    range: (a: string, b: string) => `Del ${a} al ${b}`,
    earnings: 'Ganancias de Turo en el archivo',
    cancelled: (n: number) => `${n} viaje${n === 1 ? '' : 's'} cancelado${n === 1 ? '' : 's'} sin ganancias se dejan afuera.`,
    unreadable: (n: number) => `${n} fila${n === 1 ? '' : 's'} no se pudo${n === 1 ? '' : 'ieron'} leer y se deja${n === 1 ? '' : 'n'} afuera.`,
    addCars: 'Agregar los autos de Turo que todavía no están en mi flota',
    addCarsHint: 'Quedan ocultos en tu página de reservas hasta que les pongas precio por día y los pases a Activo.',
    import: (n: number) => `Importar ${n} viaje${n === 1 ? '' : 's'}`,
    importing: 'Importando…',
    again: 'Importar otro archivo',
    done: (r: TuroImportResult) => {
      const parts = [`${r.imported} viaje${r.imported === 1 ? '' : 's'} importado${r.imported === 1 ? '' : 's'}.`]
      if (r.alreadyThere) parts.push(`${r.alreadyThere} ya estaban en tus reservas y quedaron como estaban.`)
      if (r.carsCreated) parts.push(`${r.carsCreated} auto${r.carsCreated === 1 ? '' : 's'} agregado${r.carsCreated === 1 ? '' : 's'} a tu flota, ocultos hasta que les pongas precio.`)
      if (r.carsOverLimit) parts.push(`${r.carsOverLimit} auto${r.carsOverLimit === 1 ? '' : 's'} sin agregar: llegaste al límite de autos de tu plan.`)
      if (r.withoutCar) parts.push(`${r.withoutCar} viaje${r.withoutCar === 1 ? ' no tiene' : 's no tienen'} auto asignado. Abre la reserva para elegirlo.`)
      return parts.join(' ')
    },
    viewBookings: 'Ver reservas',
    notTuro: 'Esto no parece el archivo de ganancias de Turo. Descárgalo de nuevo desde Earnings en turo.com.',
  },
}

interface Preview {
  csv: string
  trips: TuroTrip[]
  kept: number
  cancelledSkipped: number
  unreadable: number
  first: string
  last: string
  earnings: number
}

const fmtMoney = (n: number, lang: DashLang) =>
  n.toLocaleString(lang === 'es' ? 'es-US' : 'en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

const fmtDate = (d: string, lang: DashLang) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export default function TuroCsvImport({ lang = 'en' }: { lang?: DashLang }) {
  const t = TEXT[lang]
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'' | 'reading' | 'importing'>('')
  const [addCars, setAddCars] = useState(true)
  const [result, setResult] = useState<TuroImportResult | null>(null)

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setResult(null)
    setPreview(null)
    if (file.size > 10 * 1024 * 1024) {
      setError(t.tooBig)
      return
    }
    setBusy('reading')
    try {
      const csv = await file.text()
      const { trips, skipped } = parseTuroCsv(csv)
      const cancelledSkipped = trips.filter((x) => x.status === 'cancelled' && !(x.earnings && x.earnings > 0)).length
      const dates = trips.map((x) => x.pickupDate).sort()
      setPreview({
        csv,
        trips,
        kept: trips.length - cancelledSkipped,
        cancelledSkipped,
        unreadable: skipped.length,
        first: dates[0] ?? '',
        last: dates[dates.length - 1] ?? '',
        earnings: trips.reduce((s, x) => s + (x.earnings ?? 0), 0),
      })
    } catch (err) {
      setError(err instanceof TuroCsvError ? t.notTuro : String((err as Error)?.message ?? err))
    } finally {
      setBusy('')
    }
  }

  async function onImport() {
    if (!preview) return
    setBusy('importing')
    setError('')
    try {
      const r = await importTuroCsv(preview.csv, addCars)
      if (r.error) setError(r.error)
      setResult(r)
      if (!r.error) setPreview(null)
    } catch (err) {
      setError(String((err as Error)?.message ?? err))
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="glass border border-white/10 rounded-3xl p-6 space-y-4" aria-labelledby="turo-csv-title">
      <div>
        <h3 id="turo-csv-title" className="text-white font-bold text-base">{t.title}</h3>
        <p className="text-sm text-white/60 mt-1">{t.body}</p>
      </div>

      {!preview && !result?.imported && (
        <>
          <ol className="list-decimal pl-5 space-y-1 text-sm text-white/60">
            {t.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <label className="inline-flex items-center gap-2 cursor-pointer bg-white text-black hover:bg-white/90 px-5 py-2.5 rounded-xl text-sm font-bold transition-all">
            {busy === 'reading' ? t.reading : t.choose}
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={onFile} disabled={!!busy} />
          </label>
        </>
      )}

      {preview && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 grid sm:grid-cols-2 gap-3">
            <div>
              <p className="text-white font-bold">{t.found(preview.trips.length)}</p>
              {preview.first && <p className="text-xs text-white/50 mt-0.5">{t.range(fmtDate(preview.first, lang), fmtDate(preview.last, lang))}</p>}
            </div>
            <div>
              <p className="text-white font-bold">{fmtMoney(preview.earnings, lang)}</p>
              <p className="text-xs text-white/50 mt-0.5">{t.earnings}</p>
            </div>
          </div>
          {preview.cancelledSkipped > 0 && <p className="text-xs text-white/50">{t.cancelled(preview.cancelledSkipped)}</p>}
          {preview.unreadable > 0 && <p className="text-xs text-amber-300/80">{t.unreadable(preview.unreadable)}</p>}
          <label className="flex items-start gap-3 text-sm text-white/80 cursor-pointer">
            <input type="checkbox" className="mt-1" checked={addCars} onChange={(e) => setAddCars(e.target.checked)} />
            <span>
              {t.addCars}
              <span className="block text-xs text-white/45 mt-0.5">{t.addCarsHint}</span>
            </span>
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onImport}
              disabled={!!busy || preview.kept === 0}
              className="bg-white text-black hover:bg-white/90 disabled:opacity-50 px-5 py-2.5 rounded-xl text-sm font-bold transition-all"
            >
              {busy === 'importing' ? t.importing : t.import(preview.kept)}
            </button>
            <button
              type="button"
              onClick={() => setPreview(null)}
              disabled={!!busy}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white/70 hover:text-white border border-white/15"
            >
              {t.again}
            </button>
          </div>
        </div>
      )}

      {result && !result.error && (
        <div className="space-y-3">
          <p className="text-sm text-emerald-300">{t.done(result)}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard/bookings" className="bg-white text-black hover:bg-white/90 px-5 py-2.5 rounded-xl text-sm font-bold">
              {t.viewBookings}
            </Link>
            <button type="button" onClick={() => setResult(null)} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white/70 hover:text-white border border-white/15">
              {t.again}
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
    </section>
  )
}
