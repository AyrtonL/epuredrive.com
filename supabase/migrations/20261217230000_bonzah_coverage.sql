-- Bonzah rental coverage, offered by referral (Bonzah's Business Partner
-- program): the operator turns it on, the booking site shows an optional,
-- unticked "I want coverage from Bonzah" choice with Bonzah's product
-- descriptions and disclosure, and the renter buys on Bonzah's own site.
-- The renter then gives the policy number (insurance link) or the operator
-- types it in, and the operator checks it in Bonzah's partner portal before
-- handing over the car. Nothing is sold or charged by us.

alter table public.tenants
  add column if not exists bonzah_enabled boolean not null default false,
  add column if not exists bonzah_url text
    check (bonzah_url is null or (char_length(bonzah_url) <= 500 and bonzah_url ~* '^https://([a-z0-9-]+\.)*bonzah\.com(/|$)'));

-- The public booking site reads tenants as anon with column-level grants.
grant select (bonzah_enabled, bonzah_url) on public.tenants to anon;

alter table public.reservations
  add column if not exists bonzah_requested boolean not null default false,
  add column if not exists bonzah_policy_number text
    check (bonzah_policy_number is null or char_length(bonzah_policy_number) <= 80);
