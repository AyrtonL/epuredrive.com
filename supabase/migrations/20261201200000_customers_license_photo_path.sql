-- Keep the driver's license photo on the customer profile so repeat bookings
-- reuse it instead of asking for it again. The path points into the private
-- license-photos bucket (same object referenced by reservations.license_photo_path).
alter table public.customers
  add column if not exists license_photo_path text;
