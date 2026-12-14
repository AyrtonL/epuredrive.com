import { requireTenantId } from '@/lib/supabase/dashboard-auth'
import { getAuthUser } from '@/lib/supabase/server'
import PageHeader from '@/components/dashboard/PageHeader'
import { getDashLang } from '@/lib/i18n/dashboard-server'
import { jobsText } from '@/lib/i18n/jobs'
import { todayISO } from '@/lib/finance/revenue'
import { carDisplayName } from '@/lib/utils/car-display-name'
import { buildJobs, isJobDate, JOB_OPEN_STATUSES, type JobReservation, type SavedJob } from '@/lib/jobs/build'
import JobsBoard, { type TeamMember } from './JobsBoard'

export const dynamic = 'force-dynamic'

interface Props {
  searchParams?: Promise<{ d?: string }>
}

const RES_COLUMNS =
  'id, car_id, booking_code, customer_name, customer_phone, pickup_date, pickup_time, return_date, return_time, pickup_location, return_location, delivery_fee, status'

export default async function JobsPage(props: Props) {
  const searchParams = await props.searchParams;
  const { supabase, tenantId } = await requireTenantId()
  const user = await getAuthUser()
  const lang = await getDashLang()
  const t = jobsText(lang)
  const today = todayISO()
  const date = isJobDate(searchParams?.d) ? searchParams!.d! : today

  const [{ data: reservations }, { data: cars }, { data: members }, { data: saved }] = await Promise.all([
    supabase
      .from('reservations')
      .select(RES_COLUMNS)
      .eq('tenant_id', tenantId)
      .in('status', [...JOB_OPEN_STATUSES])
      .or(`pickup_date.eq.${date},return_date.eq.${date}`),
    supabase.from('cars').select('id, make, model, model_full, plate').eq('tenant_id', tenantId),
    supabase.from('profiles').select('id, full_name, role').eq('tenant_id', tenantId).order('full_name'),
    supabase
      .from('team_jobs')
      .select('reservation_id, kind, assigned_to, done_at, done_by, note')
      .eq('tenant_id', tenantId)
      .eq('job_date', date),
  ])

  type CarRow = { id: number; make: string | null; model: string | null; model_full: string | null; plate: string | null }
  const carName = new Map(
    ((cars as CarRow[] | null) ?? []).map((c) => [c.id, `${carDisplayName(c)}${c.plate ? ` · ${c.plate}` : ''}`]),
  )
  const jobs = buildJobs(
    (reservations as JobReservation[] | null) ?? [],
    date,
    (id) => (id != null ? carName.get(id) ?? `Car #${id}` : '—'),
    (saved as SavedJob[] | null) ?? [],
  )
  const team: TeamMember[] = ((members as { id: string; full_name: string | null; role: string | null }[] | null) ?? [])
    .filter((m) => m.role !== 'superuser' || m.id === user?.id)
    .map((m) => ({ id: m.id, name: m.full_name?.trim() || (m.id === user?.id ? 'Me' : 'Team member') }))

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader title={t.title} description={t.description} />
      <JobsBoard jobs={jobs} team={team} date={date} today={today} userId={user?.id ?? null} lang={lang} />
    </div>
  )
}
