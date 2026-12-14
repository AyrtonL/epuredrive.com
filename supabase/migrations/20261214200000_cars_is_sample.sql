-- A sample car added at signup so a new account doesn't open an empty dashboard.
-- Sample cars never show on the booking site, can't be booked, don't count
-- toward the plan's vehicle limit or the "add your first car" emails, and are
-- removed when the operator adds their first real car.
alter table public.cars add column if not exists is_sample boolean not null default false;
