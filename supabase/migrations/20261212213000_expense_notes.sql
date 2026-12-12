-- Free-text note on an expense. On a consigned car the owner sees it in
-- their portal under "Expenses this month".
alter table public.transactions
  add column if not exists notes text;

alter table public.transactions
  drop constraint if exists transactions_notes_length;
alter table public.transactions
  add constraint transactions_notes_length check (notes is null or char_length(notes) <= 1000);
