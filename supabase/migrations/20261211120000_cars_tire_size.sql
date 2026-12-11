-- Tire size per car (e.g. 235/55R19), kept for tire changes. Internal only:
-- it is not granted to anon, so public booking sites never read it.
alter table public.cars
  add column if not exists tire_size text
  constraint cars_tire_size_length check (tire_size is null or char_length(tire_size) <= 40);
