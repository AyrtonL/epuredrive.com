'use client'

import React from 'react'
import type { CarService, Car } from '@/lib/supabase/types'
import type { DashLang } from '@/lib/i18n/dashboard'
import { MAINTENANCE_TEXT, serviceTypeLabel, formatDay } from '@/lib/i18n/maintenance'
import { todayISO } from '@/lib/finance/revenue'
import { currentReminders, dateState, mileageState } from '@/lib/maintenance/reminders'
import { carDisplayName } from '@/lib/utils/car-display-name'

interface Props {
  services: CarService[]
  cars: Car[]
  lang?: DashLang
}

const WarnIcon = ({ className }: { className: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
)
const CalendarIcon = ({ className }: { className: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
)
const WrenchIcon = ({ className }: { className: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>
)

function AlertCard({ overdue, kicker, icon, children }: { overdue: boolean; kicker: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`flex items-start gap-3 p-4 rounded-2xl border ${overdue ? 'bg-red-500/[0.12] border-red-500/30' : 'bg-amber-500/[0.10] border-amber-500/25'}`}>
      <div className={`mt-0.5 shrink-0 w-8 h-8 rounded-xl flex items-center justify-center ${overdue ? 'bg-red-500/20' : 'bg-amber-500/20'}`}>{icon}</div>
      <div className="flex-1 min-w-0">
        <div className={`text-[10px] font-bold uppercase tracking-widest mb-0.5 ${overdue ? 'text-red-400/80' : 'text-amber-400/80'}`}>{kicker}</div>
        <div className={`text-sm font-medium ${overdue ? 'text-red-100' : 'text-amber-100'}`}>{children}</div>
      </div>
    </div>
  )
}

/**
 * One alert per reminder that still counts (the latest record of each service
 * type per car), for vehicles in the active fleet.
 */
export default function MaintenanceAlerts({ services, cars, lang = 'en' }: Props) {
  const t = MAINTENANCE_TEXT[lang]
  const today = todayISO()
  const activeCars = new Map(cars.filter((c) => c.status !== 'retired').map((c) => [c.id, c]))
  const alerts: React.ReactNode[] = []

  for (const s of currentReminders(services)) {
    const car = s.car_id != null ? activeCars.get(s.car_id) : undefined
    if (!car) continue
    const type = serviceTypeLabel(s.service_type, lang)

    const byDate = dateState(s.next_service_date, today)
    if (byDate === 'overdue' || byDate === 'soon') {
      const overdue = byDate === 'overdue'
      alerts.push(
        <AlertCard
          key={`date-${s.id}`}
          overdue={overdue}
          kicker={overdue ? t.overdueService : t.upcomingService}
          icon={overdue ? <WarnIcon className="w-4 h-4 text-red-300" /> : <CalendarIcon className="w-4 h-4 text-amber-300" />}
        >
          <span className="font-bold text-white">{carDisplayName(car)}</span>
          {' · '}
          {t.dueOn(type, formatDay(s.next_service_date, lang))}
        </AlertCard>
      )
    }

    const byMiles = mileageState(s.next_service_mileage, car.mileage)
    if ((byMiles === 'overdue' || byMiles === 'soon') && s.next_service_mileage != null && car.mileage != null) {
      const overdue = byMiles === 'overdue'
      const remaining = s.next_service_mileage - car.mileage
      const at = s.next_service_mileage.toLocaleString()
      alerts.push(
        <AlertCard
          key={`miles-${s.id}`}
          overdue={overdue}
          kicker={overdue ? t.mileageOverdue : t.mileageWarning}
          icon={<WrenchIcon className={`w-4 h-4 ${overdue ? 'text-red-300' : 'text-amber-300'}`} />}
        >
          <span className="font-bold text-white">{carDisplayName(car)}</span>
          {' · '}
          {type}
          {' · '}
          {overdue ? t.overdueBy(Math.abs(remaining).toLocaleString(), at) : t.dueIn(remaining.toLocaleString(), at)}
        </AlertCard>
      )
    }
  }

  if (alerts.length === 0) return null

  return (
    <div className="space-y-3 animate-fade-in">
      <h3 className="text-[10px] font-bold text-white/55 uppercase tracking-[0.2em] px-1">{t.alertsTitle}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{alerts}</div>
    </div>
  )
}
