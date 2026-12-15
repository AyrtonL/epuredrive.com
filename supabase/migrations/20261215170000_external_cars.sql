-- External ("rented-in") cars: a car the operator rents from someone else to
-- cover a booking (not owned, not on consignment). The operator enters what
-- they pay per day; every confirmed/active/completed booking on that car then
-- gets a matching expense in `transactions` (category car_rental), so the
-- cost shows in Expenses, the P&L and the car's profit without retyping it.
--
-- hide_from_site works for any car: hidden cars never show on the public
-- booking site and can't be booked there. External cars start hidden.

alter table public.cars
  add column if not exists is_external boolean not null default false,
  add column if not exists external_daily_cost numeric(10,2)
    check (external_daily_cost is null or external_daily_cost >= 0),
  add column if not exists external_source text
    check (external_source is null or char_length(external_source) <= 120),
  add column if not exists hide_from_site boolean not null default false;

-- The public booking site reads cars as anon with column-level grants
-- (migration 20261013180000) and filters on hide_from_site.
grant select (hide_from_site) on public.cars to anon;

-- One expense per booking, keyed by source_key 'external-car:<reservation id>'
-- (unique on tenant_id, source_key since migration 20261012230000).
-- Days = nights between pickup and return, at least 1.
create or replace function public.sync_external_car_cost(p_reservation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r   public.reservations%rowtype;
  c   public.cars%rowtype;
  v_key  text := 'external-car:' || p_reservation_id::text;
  v_days integer;
  v_desc text;
begin
  select * into r from public.reservations where id = p_reservation_id;
  if not found then
    delete from public.transactions where source_key = v_key;
    return;
  end if;

  if r.car_id is not null then
    select * into c from public.cars where id = r.car_id;
  end if;

  if r.car_id is null
     or r.tenant_id is null
     or c.id is null
     or not coalesce(c.is_external, false)
     or coalesce(c.external_daily_cost, 0) <= 0
     or lower(coalesce(r.status, '')) not in ('confirmed', 'active', 'completed')
     or r.pickup_date is null or r.return_date is null then
    delete from public.transactions where source_key = v_key;
    return;
  end if;

  v_days := greatest(1, r.return_date - r.pickup_date);
  v_desc := left(
    'Rented-in car: ' || trim(coalesce(c.make, '') || ' ' || coalesce(c.model, ''))
      || coalesce(' from ' || nullif(trim(c.external_source), ''), '')
      || ' · ' || v_days || ' day' || case when v_days = 1 then '' else 's' end
      || ' × $' || trim(to_char(c.external_daily_cost, 'FM999999990.00'))
      || ' · ' || coalesce(nullif(trim(r.customer_name), ''), 'booking'),
    500);

  -- A booking that moved to another tenant's car can't happen (RLS), but keep
  -- the key unique per tenant all the same.
  delete from public.transactions
   where source_key = v_key and tenant_id is distinct from r.tenant_id;

  insert into public.transactions
    (tenant_id, transaction_date, type, category, amount, description, car_id, payment_method, reference, source_key)
  values
    (r.tenant_id, r.pickup_date, 'expense', 'car_rental', v_days * c.external_daily_cost, v_desc, c.id, 'other',
     coalesce(r.booking_code, r.id::text), v_key)
  on conflict (tenant_id, source_key) do update
    set transaction_date = excluded.transaction_date,
        amount           = excluded.amount,
        description      = excluded.description,
        car_id           = excluded.car_id,
        reference        = excluded.reference;
end;
$$;

revoke all on function public.sync_external_car_cost(uuid) from public, anon, authenticated;

create or replace function public.reservations_external_car_cost_trg()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.transactions where source_key = 'external-car:' || old.id::text;
    return old;
  end if;
  perform public.sync_external_car_cost(new.id);
  return new;
end;
$$;

drop trigger if exists reservations_external_car_cost on public.reservations;
create trigger reservations_external_car_cost
  after insert or delete or update of car_id, pickup_date, return_date, status, customer_name, tenant_id
  on public.reservations
  for each row execute function public.reservations_external_car_cost_trg();

-- Turning a car external, changing its daily cost (or turning it back)
-- recomputes the cost of every booking on it.
create or replace function public.cars_external_car_cost_trg()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  rid uuid;
begin
  for rid in select id from public.reservations where car_id = new.id loop
    perform public.sync_external_car_cost(rid);
  end loop;
  return new;
end;
$$;

drop trigger if exists cars_external_car_cost on public.cars;
create trigger cars_external_car_cost
  after update of is_external, external_daily_cost, external_source, make, model
  on public.cars
  for each row
  when (old.is_external or new.is_external)
  execute function public.cars_external_car_cost_trg();

revoke all on function public.reservations_external_car_cost_trg() from public, anon, authenticated;
revoke all on function public.cars_external_car_cost_trg() from public, anon, authenticated;
