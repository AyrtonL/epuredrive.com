-- Weekly and monthly prices, minimum rental length and a daily mileage
-- allowance per car (lib/booking/rates.ts). All optional: a car with none of
-- them prices exactly as before (daily rate × days, unlimited miles).
alter table public.cars
  add column if not exists weekly_rate numeric(10,2) check (weekly_rate is null or weekly_rate > 0),
  add column if not exists monthly_rate numeric(10,2) check (monthly_rate is null or monthly_rate > 0),
  add column if not exists min_days integer check (min_days is null or (min_days between 1 and 365)),
  add column if not exists miles_per_day integer check (miles_per_day is null or miles_per_day > 0),
  add column if not exists extra_mile_fee numeric(10,2) check (extra_mile_fee is null or extra_mile_fee >= 0);

-- The public booking site reads cars as anon with column-level grants
-- (migration 20261013180000); these are shown on the car page.
grant select (weekly_rate, monthly_rate, min_days, miles_per_day, extra_mile_fee) on public.cars to anon;
