-- Paid plans launch: every account that exists today keeps all features for
-- free ("complimentary access"); new accounts get a 30-day free trial counted
-- from tenants.trial_started_at (already set to now() at signup).
-- See lib/plan/effective-plan.ts (hasFullAccess / getEffectivePlan).

alter table public.tenants
  add column if not exists complimentary_access boolean not null default false;

comment on column public.tenants.complimentary_access is
  'Pre-launch account: keeps every paid feature free. Set by migration or a platform admin only.';

-- Every account created before this migration stays free.
update public.tenants set complimentary_access = true;

-- Tenants can read and update their own row (tenants_own policy), so stop
-- them from granting themselves free access or restarting their trial.
-- Service role, migrations and platform superusers are not affected.
create or replace function public.tenants_guard_access_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('anon', 'authenticated') or public.is_superuser() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.complimentary_access := false;
    new.trial_started_at := now();
  elsif new.complimentary_access is distinct from old.complimentary_access
     or new.trial_started_at is distinct from old.trial_started_at then
    raise exception 'complimentary_access and trial_started_at can only be changed by a platform admin';
  end if;

  return new;
end;
$$;

drop trigger if exists tenants_guard_access_columns on public.tenants;
create trigger tenants_guard_access_columns
  before insert or update on public.tenants
  for each row execute function public.tenants_guard_access_columns();
