-- Renter protection: ID verification (Stripe Identity) and a security deposit
-- held on the renter's card (manual-capture PaymentIntent), both on the
-- operator's own connected Stripe account.
-- See lib/stripe/renter-protection.ts.

-- ── Operator settings ────────────────────────────────────────────────────
alter table public.tenants
  add column if not exists require_id_verification boolean not null default false,
  add column if not exists deposit_hold_amount numeric(10,2);

alter table public.tenants
  drop constraint if exists tenants_deposit_hold_amount_check;
alter table public.tenants
  add constraint tenants_deposit_hold_amount_check
  check (deposit_hold_amount is null or (deposit_hold_amount >= 0 and deposit_hold_amount <= 10000));

comment on column public.tenants.require_id_verification is
  'Email every online renter a Stripe Identity link (license + selfie) after booking.';
comment on column public.tenants.deposit_hold_amount is
  'Security deposit (USD) held on the renter card from pickup until the operator releases or captures it. NULL/0 = off.';

-- ── Per-reservation state ────────────────────────────────────────────────
alter table public.reservations
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_payment_method_id text,
  add column if not exists identity_token text,
  add column if not exists identity_session_id text,
  add column if not exists identity_status text,
  add column if not exists identity_verified_at timestamptz,
  add column if not exists deposit_hold_intent_id text,
  add column if not exists deposit_hold_status text,
  add column if not exists deposit_hold_amount numeric(10,2),
  add column if not exists deposit_captured_amount numeric(10,2),
  add column if not exists deposit_hold_error text;

alter table public.reservations
  drop constraint if exists reservations_identity_status_check;
alter table public.reservations
  add constraint reservations_identity_status_check
  check (identity_status is null or identity_status in
    ('pending', 'processing', 'verified', 'requires_input', 'canceled'));

alter table public.reservations
  drop constraint if exists reservations_deposit_hold_status_check;
alter table public.reservations
  add constraint reservations_deposit_hold_status_check
  check (deposit_hold_status is null or deposit_hold_status in
    ('scheduled', 'held', 'released', 'captured', 'expired', 'failed'));

create unique index if not exists reservations_identity_token_key
  on public.reservations (identity_token) where identity_token is not null;
create index if not exists reservations_identity_session_id_idx
  on public.reservations (identity_session_id) where identity_session_id is not null;
create index if not exists reservations_deposit_hold_intent_id_idx
  on public.reservations (deposit_hold_intent_id) where deposit_hold_intent_id is not null;
create index if not exists reservations_deposit_hold_due_idx
  on public.reservations (pickup_date)
  where deposit_hold_status in ('scheduled', 'expired');

-- ── Daily job: place holds for rentals that start today ──────────────────
-- 12:30 UTC ≈ 7:30am ET, before most pickups. Same pg_cron → API pattern as
-- document-expiry, registered with the cron_health_check() watchdog.
select cron.schedule(
  'deposit-holds',
  '30 12 * * *',
  $$
  select net.http_post(
    url := 'https://epuredrive.com/api/cron/deposit-holds',
    headers := jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='cron_secret')),
    timeout_milliseconds := 55000);
  $$
);

do $$
declare
  def text := pg_get_functiondef('public.cron_health_check'::regproc);
begin
  if position('''deposit-holds''' in def) = 0 then
    execute replace(def, '(''document-expiry'', 1800),',
      '(''document-expiry'', 1800),' || chr(10) || '      (''deposit-holds'', 1800),');
  end if;
end $$;
