-- A sample car added at signup so a new account doesn't open an empty dashboard.
-- Sample cars never show on the booking site, can't be booked, don't count
-- toward the plan's vehicle limit or the "add your first car" emails, and are
-- removed when the operator adds their first real car.
alter table public.cars add column if not exists is_sample boolean not null default false;

-- The public booking site reads cars as anon with column-level grants
-- (migration 20261013180000) and filters on is_sample, so anon needs it.
grant select (is_sample) on public.cars to anon;
