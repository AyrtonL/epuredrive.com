-- Owner portal language, set per owner in Consignments > Portal.
-- 'en' or 'es'; NULL follows the owner's phone / browser language.
-- The portal page and the link email both use it. The owner can still
-- switch language on the page itself (?lang=).

ALTER TABLE consignment_owners
  ADD COLUMN IF NOT EXISTS portal_lang text CHECK (portal_lang IN ('en', 'es'));
