'use client'

import { useState, useTransition } from 'react'
import { createTenant, updateTenantPlan, deleteTenant, setTenantSuspended } from '../actions'
import type { Tenant } from '@/lib/supabase/types'
import { lastActiveLabel, countActiveSince, type TenantActivitySummary } from '@/lib/tenant/activity'
import { FUNNEL_DAYS, ONBOARDING_STEPS, emptyProgress, funnel, reasonLabel, type TenantProgress } from '@/lib/tenant/onboarding'

export interface SetupAnswer {
  reason: string
  comment: string | null
  created_at: string
}

function stepTitle(label: string, reached: string | null | undefined): string {
  if (reached === undefined) return `${label}: not yet`
  if (reached === null) return `${label}: done (before tracking started)`
  return `${label}: ${new Date(reached).toLocaleString()}`
}

interface Props {
  tenants: Tenant[]
  memberCounts: Record<string, number>
  carCounts: Record<string, number>
  bookingCounts: Record<string, number>
  owners: Record<string, { name: string; email: string }>
  activity: Record<string, TenantActivitySummary>
  progress: Record<string, TenantProgress>
  setupAnswers: Record<string, SetupAnswer>
  /** Recent signups counted in the setup funnel. */
  funnelTenantIds: string[]
}

const PLAN_STYLES: Record<string, string> = {
  max: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  pro: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  free: 'text-white/40 bg-white/5 border-white/10',
}

export default function TenantsManager({ tenants, memberCounts, carCounts, bookingCounts, owners, activity, progress, setupAnswers, funnelTenantIds }: Props) {
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [newPlan, setNewPlan] = useState('free')
  const [editingPlan, setEditingPlan] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<'name' | 'active'>('name')

  function handleCreate() {
    setMsg('')
    startTransition(async () => {
      const result = await createTenant({ name: newName, slug: newSlug, plan: newPlan })
      if (result.error) {
        setMsg(result.error)
      } else {
        setMsg('Tenant created successfully.')
        setShowCreate(false)
        setNewName('')
        setNewSlug('')
        setNewPlan('free')
      }
    })
  }

  function handlePlanChange(tenantId: string, plan: string) {
    setMsg('')
    startTransition(async () => {
      const result = await updateTenantPlan(tenantId, plan)
      if (result.error) setMsg(result.error)
      else {
        setMsg('Plan updated.')
        setEditingPlan(null)
      }
    })
  }

  function handleDelete(tenantId: string) {
    setMsg('')
    startTransition(async () => {
      const result = await deleteTenant(tenantId)
      if (result.error) setMsg(result.error)
      else {
        setMsg('Tenant deleted.')
        setConfirmDelete(null)
      }
    })
  }

  function handleToggleSuspend(tenantId: string, currentlySuspended: boolean) {
    setMsg('')
    startTransition(async () => {
      const result = await setTenantSuspended(tenantId, !currentlySuspended)
      if (result.error) setMsg(result.error)
      else setMsg(currentlySuspended ? 'Tenant reactivated.' : 'Tenant suspended.')
    })
  }

  // Legacy deactivation lived in the plan column (plan = 'deactivated'), so
  // treat it like a suspension and never count it as a paid plan.
  const isInactive = (t: Tenant) => t.status === 'suspended' || t.plan === 'deactivated'
  const freePlan = tenants.filter(t => !isInactive(t) && (!t.plan || t.plan === 'free')).length
  const paidPlan = tenants.filter(t => !isInactive(t) && !!t.plan && t.plan !== 'free').length
  const activeCount = tenants.filter(t => !isInactive(t)).length
  const suspendedCount = tenants.filter(isInactive).length
  const activeLast7 = countActiveSince(tenants.map(t => t.last_seen_at), 7)

  // Setup funnel for recent signups: how many reached each step.
  const recentIds = funnelTenantIds
  const funnelRows = funnel(recentIds, progress)
  const answerCount = recentIds.filter((id) => setupAnswers[id]).length

  // Most recently active first; never-seen companies last, then by name.
  const sortedTenants = sortBy === 'name'
    ? tenants
    : [...tenants].sort((a, b) => {
        const ta = a.last_seen_at ? new Date(a.last_seen_at).getTime() : 0
        const tb = b.last_seen_at ? new Date(b.last_seen_at).getTime() : 0
        if (tb !== ta) return tb - ta
        return (a.brand_name || a.name || '').localeCompare(b.brand_name || b.name || '')
      })

  return (
    <div className="space-y-6">
      {/* Feedback */}
      {msg && (
        <div className={`p-3 rounded-xl text-sm border ${msg.includes('error') || msg.includes('Error') || msg.includes('taken') ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'}`}>
          {msg}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Total Tenants', value: tenants.length },
          { label: 'Used app · last 7 days', value: activeLast7 },
          { label: suspendedCount > 0 ? `Active · ${suspendedCount} inactive` : 'Active', value: activeCount },
          { label: 'Free Plan', value: freePlan },
          { label: 'Paid Plans', value: paidPlan },
        ].map((s) => (
          <div key={s.label} className="glass border border-amber-500/10 rounded-2xl p-4">
            <div className="text-[10px] font-bold text-amber-400/40 uppercase tracking-widest mb-2">{s.label}</div>
            <div className="text-2xl font-bold text-white">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Setup funnel */}
      <div className="glass border border-white/10 rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-white font-bold text-sm">Setup funnel · signups in the last {FUNNEL_DAYS} days</h3>
          <span className="text-white/40 text-xs">
            {recentIds.length} accounts · {answerCount} answered &quot;what&apos;s holding you back&quot;
          </span>
        </div>
        {recentIds.length === 0 ? (
          <p className="text-white/30 text-xs">No signups in this period.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            {funnelRows.map((f) => (
              <div key={f.key} className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
                <div className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">{f.label}</div>
                <div className="text-xl font-bold text-white">
                  {f.count}
                  <span className="text-white/30 text-xs font-medium"> / {recentIds.length}</span>
                </div>
                <div className="h-1 rounded-full bg-white/[0.08] mt-2 overflow-hidden">
                  <div className="h-full bg-emerald-400" style={{ width: `${Math.round((f.count / recentIds.length) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sort + Create Tenant */}
      <div className="flex items-center justify-between gap-4">
        <label className="flex items-center gap-2 text-[11px] font-bold text-white/40 uppercase tracking-widest">
          Sort
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'active')}
            className="bg-white/5 border border-white/10 rounded-lg py-1.5 px-2 text-xs text-white normal-case tracking-normal font-medium outline-none"
          >
            <option value="name">Name</option>
            <option value="active">Last active</option>
          </select>
        </label>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="bg-amber-400 text-black px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-amber-300 transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          {showCreate ? 'Cancel' : 'Create Tenant'}
        </button>
      </div>

      {showCreate && (
        <div className="glass border border-amber-500/20 rounded-3xl p-6 space-y-4">
          <h3 className="text-white font-bold text-sm">New Tenant</h3>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1">Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Company Name"
                className="w-full bg-white/5 border border-white/5 rounded-xl py-2.5 px-4 text-sm text-white outline-none focus:ring-1 focus:ring-amber-400/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1">Slug</label>
              <input
                type="text"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                placeholder="company-name"
                className="w-full bg-white/5 border border-white/5 rounded-xl py-2.5 px-4 text-sm text-white outline-none focus:ring-1 focus:ring-amber-400/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1">Plan</label>
              <select
                value={newPlan}
                onChange={(e) => setNewPlan(e.target.value)}
                className="w-full bg-white/5 border border-white/5 rounded-xl py-2.5 px-4 text-sm text-white outline-none focus:ring-1 focus:ring-amber-400/30"
              >
                <option value="free">Free</option>
                <option value="pro">Pro</option>
                <option value="max">Max</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              onClick={handleCreate}
              disabled={isPending || !newName.trim() || !newSlug.trim()}
              className="bg-amber-400 text-black px-8 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-amber-300 transition-all disabled:opacity-40"
            >
              {isPending ? 'Creating...' : 'Create'}
            </button>
          </div>
        </div>
      )}

      {/* Tenant Table */}
      <div className="glass border border-white/10 rounded-3xl overflow-x-auto">
        <table className="m-cards w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-widest text-white/30 border-b border-white/10 bg-black/20">
              <th className="px-6 py-4">Organization</th>
              <th className="px-6 py-4">Owner</th>
              <th className="px-6 py-4">Plan</th>
              <th className="px-6 py-4">Members</th>
              <th className="px-6 py-4">Cars</th>
              <th className="px-6 py-4">Bookings</th>
              <th className="px-6 py-4">Setup</th>
              <th className="px-6 py-4">Last active</th>
              <th className="px-6 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {sortedTenants.map((t) => (
              <tr key={t.id} className="hover:bg-white/[0.03] transition-colors">
                <td data-primary className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/30 text-xs font-bold">
                      {(t.brand_name || t.name || '?')[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="text-white font-medium flex items-center gap-2">
                        {t.brand_name || t.name}
                        {t.status === 'suspended' && (
                          <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/30">Suspended</span>
                        )}
                      </div>
                      {t.brand_name && t.brand_name !== t.name && (
                        <div className="text-white/30 text-xs">{t.name}</div>
                      )}
                    </div>
                  </div>
                </td>
                <td data-label="Owner" className="px-6 py-4">
                  {owners[t.id] ? (
                    <div>
                      <div className="text-white/70 text-xs font-medium">{owners[t.id].name}</div>
                      <div className="text-white/30 text-[11px]">{owners[t.id].email}</div>
                    </div>
                  ) : (
                    <span className="text-white/20 text-xs italic">No owner</span>
                  )}
                </td>
                <td data-badge className="px-6 py-4">
                  {editingPlan === t.id ? (
                    <select
                      defaultValue={t.plan || 'free'}
                      onChange={(e) => handlePlanChange(t.id, e.target.value)}
                      disabled={isPending}
                      className="bg-white/10 border border-white/10 rounded-lg py-1 px-2 text-xs text-white outline-none"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                      <option value="max">Max</option>
                    </select>
                  ) : (
                    <button
                      onClick={() => setEditingPlan(t.id)}
                      className={`inline-block px-2.5 py-1 text-[10px] font-bold tracking-widest rounded-full uppercase border cursor-pointer hover:opacity-80 transition-opacity ${PLAN_STYLES[t.plan || 'free'] ?? PLAN_STYLES.free}`}
                    >
                      {t.plan || 'free'}
                    </button>
                  )}
                </td>
                <td data-label="Members" className="px-6 py-4 text-white/50">{memberCounts[t.id] ?? 0}</td>
                <td data-label="Cars" className="px-6 py-4 text-white/50">{carCounts[t.id] ?? 0}</td>
                <td data-label="Bookings" className="px-6 py-4 text-white/50">{bookingCounts[t.id] ?? 0}</td>
                <td data-label="Setup" className="px-6 py-4">
                  {(() => {
                    const p = progress[t.id] ?? emptyProgress()
                    const next = ONBOARDING_STEPS.find((s) => s.key === p.nextStep)
                    const answer = setupAnswers[t.id]
                    return (
                      <div className="space-y-1 min-w-[9rem]">
                        <div className="flex items-center gap-1" aria-label={`${p.doneCount} of ${ONBOARDING_STEPS.length} setup steps done`}>
                          {ONBOARDING_STEPS.map((s) => {
                            const done = s.key in p.reached
                            return (
                              <span
                                key={s.key}
                                title={stepTitle(s.label, p.reached[s.key])}
                                className={`w-2.5 h-2.5 rounded-full ${done ? 'bg-emerald-400' : 'bg-white/10 border border-white/15'}`}
                              />
                            )
                          })}
                        </div>
                        <div className="text-[11px] text-white/40">
                          {next ? `Next: ${next.label}` : 'All steps done'}
                        </div>
                        {answer && (
                          <div
                            className="text-[11px] text-amber-300/80"
                            title={`${new Date(answer.created_at).toLocaleString()}${answer.comment ? ` · ${answer.comment}` : ''}`}
                          >
                            &ldquo;{reasonLabel(answer.reason)}&rdquo;
                            {answer.comment && <span className="block text-white/40 line-clamp-2">{answer.comment}</span>}
                          </div>
                        )}
                      </div>
                    )
                  })()}
                </td>
                <td data-label="Last active" className="px-6 py-4">
                  <div
                    className={`text-xs font-medium ${t.last_seen_at ? 'text-white/70' : 'text-white/20 italic'}`}
                    title={t.last_seen_at ? new Date(t.last_seen_at).toLocaleString() : undefined}
                  >
                    {lastActiveLabel(t.last_seen_at)}
                  </div>
                  {activity[t.id] && (
                    <div className="text-white/30 text-[11px]" title={`${activity[t.id].sessions_30} sessions in the last 30 days`}>
                      {activity[t.id].active_days_7}/7 · {activity[t.id].active_days_30}/30 days
                    </div>
                  )}
                </td>
                <td data-actions className="px-6 py-4">
                  {confirmDelete === t.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleDelete(t.id)}
                        disabled={isPending}
                        className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 text-xs font-bold hover:bg-red-500/30 transition-colors"
                      >
                        {isPending ? '...' : 'Confirm'}
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 text-white/40 text-xs hover:bg-white/10 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditingPlan(t.id)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 text-white/40 text-xs hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                      >
                        Edit Plan
                      </button>
                      <button
                        onClick={() => handleToggleSuspend(t.id, t.status === 'suspended')}
                        disabled={isPending}
                        className={`px-3 py-1.5 rounded-lg bg-white/5 text-white/40 text-xs transition-colors ${t.status === 'suspended' ? 'hover:text-emerald-400 hover:bg-emerald-500/10' : 'hover:text-yellow-400 hover:bg-yellow-500/10'}`}
                      >
                        {t.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                      </button>
                      <button
                        onClick={() => setConfirmDelete(t.id)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 text-white/40 text-xs hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tenants.length === 0 && (
          <div className="text-center py-16 text-white/30 text-sm">No tenants found.</div>
        )}
      </div>
    </div>
  )
}
