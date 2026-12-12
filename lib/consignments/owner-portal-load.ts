// lib/consignments/owner-portal-load.ts — server-only lookup behind an owner's portal link.
//
// Pass the admin client. Every query is scoped to the one owner inside the
// verified token (and that owner's own tenant), never to anything wider.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Consignment, ConsignmentOwner, OwnerPayout, Reservation, Transaction } from '@/lib/supabase/types'
import { PLAN_ACCESS_COLUMNS } from '@/lib/plan/effective-plan'
import { ownerPortalAllowed, verifyOwnerPortalToken } from './owner-portal'

export interface OwnerPortalTenant {
  id: string
  slug: string
  name: string | null
  brand_name: string | null
  logo_url: string | null
  owner_email: string | null
  company_phone: string | null
}

export interface OwnerPortalCar {
  id: number
  make: string | null
  model: string | null
  model_full: string | null
  year?: number | null
  plate?: string | null
}

export type OwnerPortalData =
  | { ok: false }
  | {
      ok: true
      owner: ConsignmentOwner
      tenant: OwnerPortalTenant
      consignments: Consignment[]
      cars: OwnerPortalCar[]
      reservations: Reservation[]
      expenses: Transaction[]
      /** Payments the company recorded as paid to this owner, newest first. */
      payouts: OwnerPayout[]
    }

const TENANT_COLUMNS = `id, slug, name, brand_name, logo_url, owner_email, company_phone, ${PLAN_ACCESS_COLUMNS}`

// Only what the statement needs. No renter names, emails or phones.
const RESERVATION_COLUMNS = 'id, car_id, status, total_amount, pickup_date, return_date'
const PAYOUT_COLUMNS = 'id, tenant_id, owner_id, amount, paid_on, period_month, method, note, created_at'
const EXPENSE_COLUMNS = 'id, transaction_date, type, category, amount, description, notes, car_id, owner_expense_percentage'

export async function loadOwnerPortal(
  supabase: SupabaseClient,
  token: string,
  slug: string,
): Promise<OwnerPortalData> {
  const parsed = verifyOwnerPortalToken(token)
  if (!parsed) return { ok: false }

  const { data: owner } = await supabase
    .from('consignment_owners')
    .select('*')
    .eq('id', parsed.ownerId)
    .maybeSingle()
  if (!owner || !owner.tenant_id || !owner.portal_enabled || Number(owner.portal_version ?? 1) !== parsed.version) {
    return { ok: false }
  }

  const { data: tenant } = await supabase.from('tenants').select(TENANT_COLUMNS).eq('id', owner.tenant_id).maybeSingle()
  // The link must be opened on its own company's site, and the plan must include it.
  if (!tenant || tenant.slug !== slug || !ownerPortalAllowed(tenant)) return { ok: false }

  const [{ data: consignments }, { data: payoutRows }] = await Promise.all([
    supabase.from('consignments').select('*').eq('owner_id', owner.id).eq('tenant_id', owner.tenant_id),
    supabase
      .from('owner_payouts')
      .select(PAYOUT_COLUMNS)
      .eq('owner_id', owner.id)
      .eq('tenant_id', owner.tenant_id)
      .order('paid_on', { ascending: false }),
  ])
  const payouts = (payoutRows as OwnerPayout[] | null) ?? []
  const list = ((consignments as Consignment[] | null) ?? []).filter((c) => c.car_id != null)
  const carIds = list.map((c) => c.car_id as number)

  if (carIds.length === 0) {
    return {
      ok: true,
      owner: owner as ConsignmentOwner,
      tenant: tenant as OwnerPortalTenant,
      consignments: [],
      cars: [],
      reservations: [],
      expenses: [],
      payouts,
    }
  }

  const [{ data: cars }, { data: reservations }, { data: expenses }] = await Promise.all([
    supabase.from('cars').select('id, make, model, model_full, year, plate').eq('tenant_id', owner.tenant_id).in('id', carIds),
    supabase.from('reservations').select(RESERVATION_COLUMNS).eq('tenant_id', owner.tenant_id).in('car_id', carIds),
    supabase.from('transactions').select(EXPENSE_COLUMNS).eq('tenant_id', owner.tenant_id).in('car_id', carIds),
  ])

  return {
    ok: true,
    owner: owner as ConsignmentOwner,
    tenant: tenant as OwnerPortalTenant,
    consignments: list,
    cars: (cars as OwnerPortalCar[] | null) ?? [],
    reservations: (reservations as Reservation[] | null) ?? [],
    expenses: (expenses as Transaction[] | null) ?? [],
    payouts,
  }
}
