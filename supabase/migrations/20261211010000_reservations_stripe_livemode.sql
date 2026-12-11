-- Marks which Stripe mode an online booking was paid in.
-- Netlify previews and the staging branch run Stripe in test mode against the
-- same database, so the production deposit-holds job must skip test bookings
-- (and the test site must skip live ones). NULL = booked before this column
-- existed, which was always live mode.
alter table public.reservations
  add column if not exists stripe_livemode boolean;

comment on column public.reservations.stripe_livemode is
  'Stripe mode of the online payment: true = live, false = test (staging/previews), null = before 2026-12-11 (live).';
