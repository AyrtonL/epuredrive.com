-- Tire size per car (e.g. 235/55R19), kept for tire changes. Cars with
-- staggered tires use tire_size for the front and tire_size_rear for the rear;
-- tire_size_rear stays empty when both axles match. Internal only: not granted
-- to anon, so public booking sites never read them.
alter table public.cars
  add column if not exists tire_size text
  constraint cars_tire_size_length check (tire_size is null or char_length(tire_size) <= 40),
  add column if not exists tire_size_rear text
  constraint cars_tire_size_rear_length check (tire_size_rear is null or char_length(tire_size_rear) <= 40);
