-- Storage lockdown (Dec 14, 2026)
--
-- 1. agreements: anyone (even signed out) could list every file in the bucket
--    and upload or overwrite files there. Renter signatures, signed PDFs and
--    templates are only written by server routes with the service role, except
--    the custom template, which a signed-in tenant uploads to
--    templates/<tenant_id>/. Files keep working by their exact public link
--    (public bucket links skip these policies); only listing and writing close.
-- 2. tenant-assets: any signed-in user could upload to or delete from any
--    company's folder. Now only their own <tenant_id>/ folder.
-- 3. tenant-logos: no code writes here any more and it holds no files; drop
--    the open write policies.

-- 1. agreements
drop policy if exists "agreements_public_read" on storage.objects;
drop policy if exists "agreements_authenticated_insert" on storage.objects;
drop policy if exists "agreements_authenticated_update" on storage.objects;

create policy "agreements_template_tenant_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'agreements'
    and (storage.foldername(name))[1] = 'templates'
    and (storage.foldername(name))[2] = (select public.current_tenant_id())::text
  );

create policy "agreements_template_tenant_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'agreements'
    and (storage.foldername(name))[1] = 'templates'
    and (storage.foldername(name))[2] = (select public.current_tenant_id())::text
  );

create policy "agreements_template_tenant_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'agreements'
    and (storage.foldername(name))[1] = 'templates'
    and (storage.foldername(name))[2] = (select public.current_tenant_id())::text
  )
  with check (
    bucket_id = 'agreements'
    and (storage.foldername(name))[1] = 'templates'
    and (storage.foldername(name))[2] = (select public.current_tenant_id())::text
  );

-- 2. tenant-assets
drop policy if exists "Authenticated upload tenant assets" on storage.objects;
drop policy if exists "Authenticated delete tenant assets" on storage.objects;

create policy "tenant_assets_tenant_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'tenant-assets'
    and (storage.foldername(name))[1] = (select public.current_tenant_id())::text
  );

create policy "tenant_assets_tenant_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'tenant-assets'
    and (storage.foldername(name))[1] = (select public.current_tenant_id())::text
  );

-- 3. tenant-logos
drop policy if exists "Authenticated users can upload tenant logos" on storage.objects;
drop policy if exists "Authenticated users can update tenant logos" on storage.objects;
drop policy if exists "Authenticated users can delete tenant logos" on storage.objects;
