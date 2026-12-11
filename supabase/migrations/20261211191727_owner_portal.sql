-- Owner portal: a private, read-only page where a consignment owner sees
-- their own cars, earnings, expenses and share. Reached through a signed link
-- (HMAC of owner id + portal_version, see lib/consignments/owner-portal.ts),
-- so owners need no account and never get access to the tenant's data.
--
-- portal_enabled        the operator turned the portal on for this owner
-- portal_version        bumped to make a new link; every older link stops working
-- portal_show_expenses  show the owner the expense lines behind their share

ALTER TABLE consignment_owners
  ADD COLUMN IF NOT EXISTS portal_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS portal_version integer NOT NULL DEFAULT 1 CHECK (portal_version >= 1),
  ADD COLUMN IF NOT EXISTS portal_show_expenses boolean NOT NULL DEFAULT true;
