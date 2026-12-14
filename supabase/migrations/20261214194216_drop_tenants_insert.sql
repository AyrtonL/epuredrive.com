-- Any signed-in user could create rows in public.tenants (policy with check true).
-- New companies are created by the create-tenant function with the service role,
-- and the admin panel's "create tenant" is covered by superuser_tenants_all,
-- so nothing in the app needs this policy.
drop policy if exists tenants_insert on public.tenants;
