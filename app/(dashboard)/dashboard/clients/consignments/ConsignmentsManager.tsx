'use client'

import { useState, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import type { Consignment, ConsignmentOwner, Car, Reservation, Transaction, OwnerPayout } from '@/lib/supabase/types'
import { deleteOwner, deleteConsignment, deleteOwnerPayout } from './actions'
import { groupOwnerPayouts } from '@/lib/consignments/payouts'
import OwnerModal from './OwnerModal'
import ConsignmentModal from './ConsignmentModal'
import PortalModal from './PortalModal'
import PayoutModal from './PayoutModal'
import { ownerBalance, paidByOwner, payoutsForOwner, formatPeriodMonth } from '@/lib/consignments/owner-payouts'
import DatePicker from '@/components/ui/DatePicker'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { formatDate, formatMoney } from '@/lib/utils/format'

interface Props {
  owners: ConsignmentOwner[]
  consignments: Consignment[]
  cars: Car[]
  reservations: Reservation[]
  expenses: Transaction[]
  /** Payments recorded as paid to owners, all time. */
  payouts: OwnerPayout[]
  /** Owner portal links by owner id, for owners whose portal is on. */
  portalLinks: Record<string, string>
  /** Whether the plan includes the owner portal. */
  portalAllowed: boolean
}

const money = (n: number) => formatMoney(n, { cents: false })
/** Signed money: negative balances read as "-$356" (owner owes). */
const signedMoney = (n: number) => (n < 0 ? `-${money(-n)}` : money(n))
const pctNum = (v: unknown): number | null => (v == null || v === '' ? null : Number(v))

export default function ConsignmentsManager({ owners, consignments, cars, reservations, expenses, payouts, portalLinks, portalAllowed }: Props) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [ownerModalOpen, setOwnerModalOpen] = useState(false)
  const [editingOwner, setEditingOwner] = useState<ConsignmentOwner | null>(null)

  const [carModalOpen, setCarModalOpen] = useState(false)
  const [carOwnerId, setCarOwnerId] = useState<string>('')
  const [carDefaultPct, setCarDefaultPct] = useState<number | null>(70)
  const [carDefaultExpPct, setCarDefaultExpPct] = useState<number | null>(null)
  const [editingCar, setEditingCar] = useState<Consignment | null>(null)

  const [portalOwner, setPortalOwner] = useState<ConsignmentOwner | null>(null)
  const [payoutOwner, setPayoutOwner] = useState<ConsignmentOwner | null>(null)
  const [openPayouts, setOpenPayouts] = useState<Record<string, boolean>>({})

  const carMap = useMemo(
    () => Object.fromEntries(cars.map(c => [c.id, `${carDisplayName(c)}`])),
    [cars]
  )

  const groups = useMemo(
    () => groupOwnerPayouts({ owners, consignments, reservations, expenses, from: fromDate, to: toDate }),
    [owners, consignments, reservations, expenses, fromDate, toDate]
  )

  // What is still owed is all-time, whatever period is picked above.
  const allTimeShare = useMemo(() => {
    const m = new Map<string, number>()
    for (const g of groupOwnerPayouts({ owners, consignments, reservations, expenses })) m.set(g.owner.id, g.totalOwnerShare)
    return m
  }, [owners, consignments, reservations, expenses])
  const paid = useMemo(() => paidByOwner(payouts), [payouts])
  const owedFor = (ownerId: string) => ownerBalance(allTimeShare.get(ownerId) ?? 0, paid.get(ownerId) ?? 0)

  function handleDeletePayout(id: string) {
    if (!confirm('Delete this payout record? The owner will no longer see it.')) return
    startTransition(async () => {
      const { error } = await deleteOwnerPayout(id)
      if (error) alert(error)
      else router.refresh()
    })
  }

  // Cars already consigned (to exclude from the Add-Car dropdown).
  const consignedCarIds = useMemo(() => new Set(consignments.map(c => c.car_id)), [consignments])

  function openNewOwner() { setEditingOwner(null); setOwnerModalOpen(true) }
  function openEditOwner(o: ConsignmentOwner) { setEditingOwner(o); setOwnerModalOpen(true) }

  function openAddCar(o: ConsignmentOwner) {
    setCarOwnerId(o.id); setCarDefaultPct(o.default_percentage == null ? 70 : Number(o.default_percentage)); setCarDefaultExpPct(pctNum(o.default_expense_percentage)); setEditingCar(null); setCarModalOpen(true)
  }
  function openEditCar(o: ConsignmentOwner, c: Consignment) {
    setCarOwnerId(o.id); setCarDefaultPct(o.default_percentage == null ? 70 : Number(o.default_percentage)); setCarDefaultExpPct(pctNum(o.default_expense_percentage)); setEditingCar(c); setCarModalOpen(true)
  }

  function handleDeleteOwner(o: ConsignmentOwner) {
    if (!confirm(`Delete owner ${o.name}? This cannot be undone.`)) return
    startTransition(async () => {
      const { error } = await deleteOwner(o.id)
      if (error) alert(error)
      else router.refresh()
    })
  }

  function handleDeleteCar(id: string) {
    if (!confirm('Remove this car from the consignment? This cannot be undone.')) return
    startTransition(async () => { await deleteConsignment(id); router.refresh() })
  }

  // For the car modal: allow the currently-edited car plus any not-yet-consigned car.
  const selectableCars = useMemo(() => {
    const editingId = editingCar?.car_id
    return cars.filter(c => !consignedCarIds.has(c.id) || c.id === editingId)
  }, [cars, consignedCarIds, editingCar])

  return (
    <div>
      {/* Period filter + New Owner */}
      <div className="flex flex-wrap gap-4 mb-6 items-center justify-between">
        <div className="flex gap-3 items-center flex-wrap">
          <span className="text-xs text-white/40 uppercase tracking-widest font-bold">Period:</span>
          <DatePicker value={fromDate} onChange={setFromDate}
            className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/20" />
          <span className="text-white/30">→</span>
          <DatePicker value={toDate} onChange={setToDate} min={fromDate || undefined}
            className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/20" />
          {(fromDate || toDate) && (
            <button onClick={() => { setFromDate(''); setToDate('') }} className="text-xs text-white/40 hover:text-white transition-colors">Clear</button>
          )}
        </div>
        <button onClick={openNewOwner}
          className="bg-white text-black hover:bg-white/90 px-6 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-white/10">
          + New Owner
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="text-white/30 text-sm py-12 text-center bg-white/5 rounded-2xl border border-white/5">
          No owners yet. Click &quot;New Owner&quot; to add a vehicle owner.
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(g => (
            <div key={g.owner.id} className="glass border border-white/10 rounded-3xl overflow-hidden">
              {/* Owner header */}
              <div className="px-6 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-4">
                <div>
                  <div className="text-white font-bold text-base">{g.owner.name}</div>
                  <div className="text-white/40 text-xs mt-1">
                    {g.owner.email || ''}{g.owner.phone ? ` · ${g.owner.phone}` : ''}
                    {g.owner.default_percentage != null ? ` · default ${Number(g.owner.default_percentage)}%` : ''}
                    {g.owner.default_expense_percentage != null ? ` · ${Number(g.owner.default_expense_percentage)}% of expenses` : ''}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => setPortalOwner(g.owner)}
                    title="Private page where this owner sees their earnings"
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${g.owner.portal_enabled ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25' : 'bg-white/10 hover:bg-white/20 text-white'}`}>
                    {g.owner.portal_enabled ? '● Portal' : 'Portal'}
                  </button>
                  <button onClick={() => openAddCar(g.owner)}
                    className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-full text-xs font-semibold transition-colors">+ Add car</button>
                  <button onClick={() => openEditOwner(g.owner)}
                    className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors text-xs">✎</button>
                  <button onClick={() => handleDeleteOwner(g.owner)}
                    className="w-8 h-8 bg-red-500/10 hover:bg-red-500/20 rounded-full flex items-center justify-center text-red-400 transition-colors text-xs">✕</button>
                </div>
              </div>

              {/* Combined payout */}
              <div className="px-6 py-4 grid grid-cols-2 md:grid-cols-6 gap-4 border-b border-white/10">
                {[
                  [g.totalOwnerShare < 0 ? 'Owner Owes' : 'Combined Owner Payout', signedMoney(g.totalOwnerShare), g.totalOwnerShare < 0 ? 'text-red-400' : 'text-emerald-400'],
                  ["éPure's Share", signedMoney(g.totalEpureShare), g.totalEpureShare < 0 ? 'text-red-400' : 'text-blue-400'],
                  ['Completed Revenue', money(g.totalEarnedGross), 'text-white/60'],
                  ['Total Expenses', g.totalExpenses > 0 ? `-${money(g.totalExpenses)}` : money(0), 'text-red-400/70'],
                  ["Owner's Expenses", g.totalOwnerExpenses > 0 ? `-${money(g.totalOwnerExpenses)}` : money(0), 'text-red-400/60'],
                  ['In Progress (active)', money(g.totalActiveOwnerShare), 'text-amber-400/70'],
                ].map(([label, value, cls]) => (
                  <div key={label as string}>
                    <div className="text-[10px] text-white/30 uppercase tracking-widest mb-1">{label}</div>
                    <div className={`text-lg font-black tracking-tighter ${cls}`}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Payouts: all time, whatever period is picked */}
              {(() => {
                const ownerPayouts = payoutsForOwner(payouts, g.owner.id)
                const paidTotal = paid.get(g.owner.id) ?? 0
                const owed = owedFor(g.owner.id)
                const open = !!openPayouts[g.owner.id]
                return (
                  <div className="px-6 py-3 border-b border-white/10 bg-white/[0.02]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                        <span className="text-[10px] text-white/30 uppercase tracking-widest">All time</span>
                        <span className="text-white/60">Paid <span className="font-bold text-white/90">{money(paidTotal)}</span></span>
                        <span className="text-white/60">
                          {owed < 0 ? 'Paid ahead or owner owes' : 'Still owed'}{' '}
                          <span className={`font-bold ${owed > 0 ? 'text-amber-300' : owed < 0 ? 'text-red-400' : 'text-emerald-400'}`}>{signedMoney(owed)}</span>
                        </span>
                        {ownerPayouts.length > 0 && (
                          <button onClick={() => setOpenPayouts(s => ({ ...s, [g.owner.id]: !open }))}
                            className="text-xs text-white/40 hover:text-white transition-colors">
                            {open ? 'Hide payments' : `Show ${ownerPayouts.length} payment${ownerPayouts.length === 1 ? '' : 's'}`}
                          </button>
                        )}
                      </div>
                      <button onClick={() => setPayoutOwner(g.owner)}
                        className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors">
                        + Record payout
                      </button>
                    </div>
                    {open && ownerPayouts.length > 0 && (
                      <div className="mt-3 divide-y divide-white/5 rounded-xl bg-white/5">
                        {ownerPayouts.map(p => (
                          <div key={p.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm group/payout">
                            <div className="text-white/70">
                              {formatDate(p.paid_on)}
                              {p.period_month ? <span className="text-white/40"> · for {formatPeriodMonth(p.period_month)}</span> : null}
                              {p.method ? <span className="text-white/40"> · {p.method}</span> : null}
                              {p.note ? <div className="text-xs text-white/40 italic">{p.note}</div> : null}
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-bold text-emerald-300">{formatMoney(p.amount)}</span>
                              <button onClick={() => handleDeletePayout(p.id)} title="Delete this payout record"
                                className="w-7 h-7 bg-red-500/10 hover:bg-red-500/20 rounded-full flex items-center justify-center text-red-400 transition-colors text-xs opacity-0 group-hover/payout:opacity-100 focus:opacity-100">✕</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })()}

              {/* Per-car breakdown */}
              {g.cars.length === 0 ? (
                <div className="px-6 py-6 text-white/30 text-sm text-center">
                  No cars yet. Click &quot;+ Add car&quot; to consign a vehicle to {g.owner.name}.
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {g.cars.map(cp => {
                    const con = cp.consignment
                    const contract = con.contract_start && con.contract_end
                      ? `${formatDate(con.contract_start)} → ${formatDate(con.contract_end)}`
                      : con.contract_start ? `From ${formatDate(con.contract_start)}` : 'No contract dates'
                    return (
                      <div key={con.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 group">
                        <div className="min-w-[180px]">
                          <div className="text-white/90 font-medium text-sm">
                            {con.car_id != null ? carMap[con.car_id] ?? `Car #${con.car_id}` : '—'}
                          </div>
                          <div className="text-white/30 text-xs mt-0.5">📅 {contract}</div>
                        </div>
                        <div className="flex items-center gap-6 text-right flex-wrap">
                          <div>
                            <div className="text-[9px] text-white/30 uppercase tracking-widest">Split</div>
                            <div className="text-sm font-bold text-emerald-300">{cp.ownerPct}%</div>
                            <div className="text-[10px] text-white/40" title="Owner's share of this car's expenses">
                              {cp.ownerExpensePct}% exp
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-white/30 uppercase tracking-widest">Completed</div>
                            <div className="text-sm font-bold text-white/70">{money(cp.earnedGross)}</div>
                          </div>
                          <div>
                            <div className="text-[9px] text-white/30 uppercase tracking-widest">Expenses</div>
                            <div className="text-sm font-bold text-red-400/60">{cp.expenses > 0 ? `-${money(cp.expenses)}` : money(0)}</div>
                            {cp.expenses > 0 && (
                              <div className="text-[10px] text-white/40">owner -{money(cp.ownerExpenses)}</div>
                            )}
                          </div>
                          <div>
                            <div className="text-[9px] text-white/30 uppercase tracking-widest">{cp.ownerShare < 0 ? 'Owner Owes' : 'Owner Share'}</div>
                            <div className={`text-sm font-black ${cp.ownerShare < 0 ? 'text-red-400' : 'text-emerald-400'}`}>{signedMoney(cp.ownerShare)}</div>
                          </div>
                          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => openEditCar(g.owner, con)}
                              className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors text-xs">✎</button>
                            <button onClick={() => handleDeleteCar(con.id)}
                              className="w-8 h-8 bg-red-500/10 hover:bg-red-500/20 rounded-full flex items-center justify-center text-red-400 transition-colors text-xs">✕</button>
                          </div>
                        </div>
                        {con.notes && <div className="w-full mt-2 p-3 bg-white/5 rounded-xl text-xs text-white/40 italic">{con.notes}</div>}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <PortalModal
        isOpen={!!portalOwner}
        onClose={() => setPortalOwner(null)}
        owner={portalOwner ? owners.find(o => o.id === portalOwner.id) ?? portalOwner : null}
        link={portalOwner ? portalLinks[portalOwner.id] ?? null : null}
        allowed={portalAllowed}
      />
      <PayoutModal
        isOpen={!!payoutOwner}
        onClose={() => setPayoutOwner(null)}
        owner={payoutOwner}
        owed={payoutOwner ? owedFor(payoutOwner.id) : 0}
      />
      <OwnerModal isOpen={ownerModalOpen} onClose={() => setOwnerModalOpen(false)} owner={editingOwner} />
      <ConsignmentModal
        isOpen={carModalOpen}
        onClose={() => setCarModalOpen(false)}
        ownerId={carOwnerId}
        defaultPercentage={carDefaultPct}
        defaultExpensePercentage={carDefaultExpPct}
        consignment={editingCar}
        cars={selectableCars}
      />
    </div>
  )
}
