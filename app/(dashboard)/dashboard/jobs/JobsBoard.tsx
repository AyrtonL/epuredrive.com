'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useToast } from '@/components/ui/Toast'
import type { DashLang } from '@/lib/i18n/dashboard'
import { jobsText } from '@/lib/i18n/jobs'
import { filterJobs, jobCounts, shiftDate, type Job, type JobFilter } from '@/lib/jobs/build'
import { formatClock } from '@/lib/daily-schedule/build'
import { assignJob, setJobDone } from './actions'

export interface TeamMember {
  id: string
  name: string
}

interface Props {
  jobs: Job[]
  team: TeamMember[]
  date: string
  today: string
  userId: string | null
  lang: DashLang
}

const KIND_STYLE: Record<string, string> = {
  pickup: 'bg-emerald-500/15 text-emerald-300',
  delivery: 'bg-sky-500/15 text-sky-300',
  return: 'bg-amber-500/15 text-amber-300',
  cleaning: 'bg-violet-500/15 text-violet-300',
}

function dayLabel(date: string, lang: DashLang): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  })
}

function clockOf(iso: string, lang: DashLang): string {
  return new Date(iso).toLocaleTimeString(lang === 'es' ? 'es-ES' : 'en-US', {
    hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York',
  })
}

export default function JobsBoard({ jobs, team, date, today, userId, lang }: Props) {
  const t = jobsText(lang)
  const router = useRouter()
  const toast = useToast()
  const [pending, startTransition] = useTransition()
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [filter, setFilter] = useState<JobFilter>('all')
  // Optimistic copy so a tap shows at once.
  const [local, setLocal] = useState<Record<string, Partial<Job>>>({})

  const merged = useMemo(() => jobs.map((j) => ({ ...j, ...(local[j.key] ?? {}) })), [jobs, local])
  const shown = useMemo(() => filterJobs(merged, filter, userId), [merged, filter, userId])
  const counts = jobCounts(merged)
  const nameOf = (id: string | null) => team.find((m) => m.id === id)?.name ?? ''
  const solo = team.length <= 1

  function run(job: Job, patch: Partial<Job>, action: () => Promise<{ error: string | null }>) {
    setBusyKey(job.key)
    setLocal((s) => ({ ...s, [job.key]: { ...(s[job.key] ?? {}), ...patch } }))
    startTransition(async () => {
      const res = await action()
      setBusyKey(null)
      if (res.error) {
        toast.error(res.error || t.error)
        setLocal((s) => { const n = { ...s }; delete n[job.key]; return n })
      } else {
        router.refresh()
      }
    })
  }

  const kindLabel = (j: Job) => (j.kind === 'pickup' ? (j.delivery ? t.delivery : t.pickup) : j.kind === 'return' ? t.return : t.cleaning)
  const filters: [JobFilter, string][] = solo
    ? [['all', t.all], ['open', t.open]]
    : [['all', t.all], ['mine', t.mine], ['open', t.open], ['unassigned', t.unassigned]]

  return (
    <div className="space-y-4">
      {/* Day picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={`?d=${shiftDate(date, -1)}`} aria-label={t.prev}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/70">‹</Link>
          <div className="text-white font-bold capitalize min-w-[12rem] text-center">{dayLabel(date, lang)}</div>
          <Link href={`?d=${shiftDate(date, 1)}`} aria-label={t.next}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/70">›</Link>
          {date !== today && (
            <Link href="?" className="ml-1 text-xs font-semibold text-white/50 hover:text-white">{t.today}</Link>
          )}
        </div>
        <div className="text-xs text-white/50">{t.summary(counts.done, counts.total, solo ? 0 : counts.unassigned)}</div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {filters.map(([f, label]) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${filter === f ? 'bg-white text-black' : 'bg-white/5 text-white/60 hover:bg-white/10'}`}>
            {label}
          </button>
        ))}
      </div>

      {merged.length === 0 ? (
        <div className="text-white/40 text-sm py-12 text-center bg-white/5 rounded-2xl border border-white/5">{t.empty}</div>
      ) : shown.length === 0 ? (
        <div className="text-white/40 text-sm py-8 text-center bg-white/5 rounded-2xl border border-white/5">{t.emptyFilter}</div>
      ) : (
        <ul className="glass border border-white/10 rounded-3xl divide-y divide-white/5 overflow-hidden">
          {shown.map((j) => {
            const done = !!j.doneAt
            const busy = pending && busyKey === j.key
            const clock = formatClock(j.time)
            return (
              <li key={j.key} className={`px-5 py-4 flex flex-wrap items-center gap-4 ${done ? 'opacity-60' : ''}`}>
                <button
                  onClick={() => run(j, { doneAt: done ? null : new Date().toISOString(), doneBy: done ? null : userId }, () => setJobDone(j.reservationId, j.kind, !done))}
                  disabled={busy}
                  aria-label={done ? t.undo : t.markDone}
                  title={done ? t.undo : t.markDone}
                  className={`w-7 h-7 shrink-0 rounded-full border-2 flex items-center justify-center text-xs transition-colors disabled:opacity-50 ${done ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-white/30 hover:border-white/70 text-transparent'}`}>
                  ✓
                </button>
                <div className="w-20 shrink-0 text-sm tabular-nums text-white/80">
                  {clock ?? <span className="text-white/40 text-xs">{t.noTime}</span>}
                  {j.kind === 'cleaning' && <div className="text-[10px] text-white/40">{t.afterReturn}</div>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${KIND_STYLE[j.kind === 'pickup' && j.delivery ? 'delivery' : j.kind]}`}>{kindLabel(j)}</span>
                    <span className={`text-sm font-semibold text-white truncate ${done ? 'line-through' : ''}`}>{j.vehicle}</span>
                  </div>
                  <div className="text-xs text-white/50 mt-1 truncate">
                    {j.customer}
                    {j.location ? ` · ${j.location}` : ''}
                    {j.bookingCode ? (
                      <> · <Link href={`/dashboard/bookings?q=${encodeURIComponent(j.bookingCode)}`} className="hover:text-white underline-offset-2 hover:underline">{t.booking} {j.bookingCode}</Link></>
                    ) : null}
                    {j.phone ? <> · <a href={`tel:${j.phone}`} className="hover:text-white">{t.call}</a></> : null}
                  </div>
                  {done && j.doneAt && (
                    <div className="text-[11px] text-emerald-300/80 mt-1">
                      {j.doneBy && nameOf(j.doneBy) ? t.doneBy(nameOf(j.doneBy), clockOf(j.doneAt, lang)) : t.doneAt(clockOf(j.doneAt, lang))}
                    </div>
                  )}
                </div>
                {!solo && (
                  <select
                    aria-label={t.assignTo}
                    value={j.assignedTo ?? ''}
                    disabled={busy}
                    onChange={(e) => {
                      const v = e.target.value || null
                      run(j, { assignedTo: v }, () => assignJob(j.reservationId, j.kind, v))
                    }}
                    className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-white/20 max-w-[11rem]">
                    <option value="">{t.nobody}</option>
                    {team.map((m) => (
                      <option key={m.id} value={m.id}>{m.id === userId ? `${m.name} (${lang === 'es' ? 'yo' : 'me'})` : m.name}</option>
                    ))}
                  </select>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {solo && merged.length > 0 && <p className="text-xs text-white/40">{t.soloHint}</p>}
    </div>
  )
}
