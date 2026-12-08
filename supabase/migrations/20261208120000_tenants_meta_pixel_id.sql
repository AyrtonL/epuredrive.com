-- Tenant's own Meta (Facebook/Instagram) Pixel, loaded on their public booking
-- site so Instagram/Facebook ads can optimise for real bookings. Rendered into
-- page script, so only a plain numeric id is allowed.
alter table public.tenants
  add column if not exists meta_pixel_id text
  constraint tenants_meta_pixel_id_format check (meta_pixel_id ~ '^[0-9]{10,20}$');

-- Public sites read tenants as anon through column grants (PUBLIC_TENANT_COLUMNS).
grant select (meta_pixel_id) on public.tenants to anon;
