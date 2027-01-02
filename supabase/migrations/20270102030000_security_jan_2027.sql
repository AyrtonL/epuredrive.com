-- January 2027 security review fixes
--
-- 1. agreements bucket -> private.
--    It holds renter and tenant signature images (and, when generated, signed
--    PDFs and custom templates). Anyone with a file's link could open it.
--    From now on the app serves these files through short-lived signed URLs
--    created server-side (lib/agreements/storage.ts). The listing/write
--    policies from 20261214192129_storage_lockdown.sql stay as they are.
--    Stored URLs in reservations/tenants are NOT rewritten: the signature URL
--    is part of each signed agreement's tamper-evidence hash.
update storage.buckets set public = false where id = 'agreements';

-- 2. Availability helpers: no code calls these through the API (the booking
--    flow checks availability server-side with the service role), so signed-out
--    visitors don't need to run them. Signed-in users and the service role keep
--    access. EXECUTE is granted to PUBLIC by default, so revoke it there too.
revoke execute on function public.check_car_availability(integer, date, date) from public, anon;
revoke execute on function public.get_car_unavailable_ranges(integer) from public, anon;
grant execute on function public.check_car_availability(integer, date, date) to authenticated, service_role;
grant execute on function public.get_car_unavailable_ranges(integer) to authenticated, service_role;

-- Not changed on purpose: public.current_tenant_id() and public.is_superuser().
-- RLS policies on ~15 tables (role "public") and the tenants/profiles guard
-- triggers call them for signed-out requests too. Without EXECUTE, those
-- requests would fail with "permission denied" instead of returning nothing.
-- For a signed-out caller they return NULL / false, so they expose nothing.
