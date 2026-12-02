-- Receipts ("tickets") attached to expense transactions.
alter table public.transactions
  add column if not exists receipt_path text;

-- Private bucket, same pattern as license-photos: receipts can contain card
-- digits / addresses, so access is via short-lived signed URLs only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'expense-receipts', 'expense-receipts', false, 10485760,
  array['image/jpeg','image/png','image/webp','image/heic','application/pdf']
)
on conflict (id) do nothing;

create policy "expense_receipts_tenant_select" on storage.objects
for select to authenticated
using (bucket_id = 'expense-receipts' and (storage.foldername(name))[1] = (current_tenant_id())::text);

create policy "expense_receipts_tenant_insert" on storage.objects
for insert to authenticated
with check (bucket_id = 'expense-receipts' and (storage.foldername(name))[1] = (current_tenant_id())::text);

create policy "expense_receipts_tenant_delete" on storage.objects
for delete to authenticated
using (bucket_id = 'expense-receipts' and (storage.foldername(name))[1] = (current_tenant_id())::text);
