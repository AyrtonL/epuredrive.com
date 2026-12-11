-- Booking taxes: let each company charge sales tax and other taxes/fees on bookings.
--
-- tax_settings already holds the rates used by the Finance > Taxes estimate.
-- New columns let a row be a fixed fee (per day or per rental) and choose whether
-- it is charged on bookings. charge_on_bookings defaults to false, so existing rows
-- keep working as estimate-only until the company turns them on in Settings > Taxes.
--
-- reservations / pending_checkouts get the tax charged on each booking.
-- total_amount stays the revenue before tax; the renter paid total_amount + tax_amount
-- (+ surcharge where it is stored apart).

alter table public.tax_settings
  add column if not exists calc_type text not null default 'percent',
  add column if not exists amount numeric(10,2),
  add column if not exists max_days integer,
  add column if not exists charge_on_bookings boolean not null default false;

alter table public.tax_settings
  drop constraint if exists tax_settings_calc_type_check,
  add constraint tax_settings_calc_type_check
    check (calc_type in ('percent', 'per_day', 'flat')),
  drop constraint if exists tax_settings_applies_to_check,
  add constraint tax_settings_applies_to_check
    check (applies_to in ('all', 'rental', 'service', 'addon')),
  drop constraint if exists tax_settings_value_check,
  add constraint tax_settings_value_check
    check (
      (calc_type = 'percent' and rate > 0 and rate <= 1)
      or (calc_type in ('per_day', 'flat') and amount is not null and amount > 0 and rate >= 0)
    ),
  drop constraint if exists tax_settings_max_days_check,
  add constraint tax_settings_max_days_check
    check (max_days is null or (calc_type = 'per_day' and max_days > 0));

create index if not exists tax_settings_tenant_booking_idx
  on public.tax_settings (tenant_id)
  where is_active and charge_on_bookings;

alter table public.reservations
  add column if not exists tax_amount numeric(10,2),
  add column if not exists tax_lines jsonb;

alter table public.pending_checkouts
  add column if not exists tax_amount numeric(10,2),
  add column if not exists tax_lines jsonb;

comment on column public.tax_settings.charge_on_bookings is
  'true = added to every new booking (site, checkout, agreement); false = only used for the Finance > Taxes estimate';
comment on column public.reservations.tax_amount is
  'Tax charged on this booking, in dollars. Not included in total_amount.';
comment on column public.reservations.tax_lines is
  'Breakdown of tax_amount: [{name, calc_type, rate, amount}]';
