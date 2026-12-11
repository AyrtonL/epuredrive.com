-- The language the renter booked in on the public booking site, so the emails
-- to that renter (request received, confirmation, agreement, reminders) go out
-- in it. NULL = booked before this column existed, or from another source:
-- English, as before.
alter table public.reservations
  add column if not exists lang text
  check (lang is null or lang in ('en', 'es'));

comment on column public.reservations.lang is
  'Language the renter booked in (en/es); renter emails follow it. NULL = English.';

-- Square card checkouts keep the booking in pending_checkouts until the
-- payment webhook creates the reservation; the language rides along.
alter table public.pending_checkouts
  add column if not exists lang text
  check (lang is null or lang in ('en', 'es'));
