-- Onboarding funnel: where new accounts stop during setup, and why.
--
-- 1. tenant_onboarding_steps: one row per tenant per setup step, stamped the
--    first time the account reaches it. Database triggers write it, so every
--    path counts (dashboard, Turo import, admin edits) and no app code can
--    forget to. Steps (see lib/tenant/onboarding.ts):
--      company_details  company phone, address or WhatsApp filled in
--      branding         logo uploaded
--      first_car        first real car (the signup sample car never counts)
--      site_live        first real car that shows on the booking site
--      payments         Stripe or Square connected
--      first_booking    first reservation on a real car
--    reached_at NULL = the account had already reached the step when
--    tracking started (backfill below), so the date is unknown.
--
-- 2. onboarding_feedback: answers to "What's holding you back?" in the
--    first-car activation emails (app/(marketing)/setup-feedback).
--
-- Triggers fire only on the columns that matter (never on last_seen_at or
-- telematics updates), and each write is an INSERT ... ON CONFLICT DO NOTHING.

CREATE TABLE IF NOT EXISTS tenant_onboarding_steps (
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  step       text NOT NULL CHECK (step IN ('company_details','branding','first_car','site_live','payments','first_booking')),
  reached_at timestamptz DEFAULT now(),
  PRIMARY KEY (tenant_id, step)
);

COMMENT ON TABLE tenant_onboarding_steps IS
  'First time each tenant reached each setup step. Written by triggers. reached_at NULL = reached before tracking began (2026-12-28 backfill).';

ALTER TABLE tenant_onboarding_steps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS superuser_tenant_onboarding_steps_select ON tenant_onboarding_steps;
CREATE POLICY superuser_tenant_onboarding_steps_select ON tenant_onboarding_steps
  FOR SELECT USING ((SELECT is_superuser()));

REVOKE ALL ON tenant_onboarding_steps FROM anon;
REVOKE INSERT, UPDATE, DELETE ON tenant_onboarding_steps FROM authenticated;

CREATE OR REPLACE FUNCTION record_onboarding_step(p_tenant_id uuid, p_step text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO tenant_onboarding_steps (tenant_id, step)
  SELECT p_tenant_id, p_step
   WHERE p_tenant_id IS NOT NULL
  ON CONFLICT (tenant_id, step) DO NOTHING;
$$;

REVOKE ALL ON FUNCTION record_onboarding_step(uuid, text) FROM PUBLIC, anon, authenticated;

-- tenants: company details, branding, payments
CREATE OR REPLACE FUNCTION onboarding_steps_from_tenant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(btrim(NEW.company_phone), '') <> ''
     OR coalesce(btrim(NEW.company_address), '') <> ''
     OR coalesce(btrim(NEW.whatsapp_phone), '') <> '' THEN
    PERFORM record_onboarding_step(NEW.id, 'company_details');
  END IF;
  IF coalesce(btrim(NEW.logo_url), '') <> '' THEN
    PERFORM record_onboarding_step(NEW.id, 'branding');
  END IF;
  IF coalesce(NEW.stripe_account_id, '') <> '' OR coalesce(NEW.square_merchant_id, '') <> '' THEN
    PERFORM record_onboarding_step(NEW.id, 'payments');
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS tenants_onboarding_steps ON tenants;
CREATE TRIGGER tenants_onboarding_steps
  AFTER INSERT OR UPDATE OF company_phone, company_address, whatsapp_phone, logo_url, stripe_account_id, square_merchant_id
  ON tenants
  FOR EACH ROW EXECUTE FUNCTION onboarding_steps_from_tenant();

-- cars: first real car, site live
CREATE OR REPLACE FUNCTION onboarding_steps_from_car()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_sample THEN
    RETURN NULL;
  END IF;
  PERFORM record_onboarding_step(NEW.tenant_id, 'first_car');
  -- Same rule as the tenant sitemap: a bookable, visible car.
  IF NEW.status IN ('available', 'active') AND NOT NEW.hide_from_site THEN
    PERFORM record_onboarding_step(NEW.tenant_id, 'site_live');
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS cars_onboarding_steps ON cars;
CREATE TRIGGER cars_onboarding_steps
  AFTER INSERT OR UPDATE OF is_sample, status, hide_from_site, tenant_id
  ON cars
  FOR EACH ROW EXECUTE FUNCTION onboarding_steps_from_car();

-- reservations: first booking on a real car
CREATE OR REPLACE FUNCTION onboarding_steps_from_reservation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.car_id IS NULL OR NOT EXISTS (SELECT 1 FROM cars c WHERE c.id = NEW.car_id AND c.is_sample) THEN
    PERFORM record_onboarding_step(NEW.tenant_id, 'first_booking');
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS reservations_onboarding_steps ON reservations;
CREATE TRIGGER reservations_onboarding_steps
  AFTER INSERT ON reservations
  FOR EACH ROW EXECUTE FUNCTION onboarding_steps_from_reservation();

REVOKE ALL ON FUNCTION onboarding_steps_from_tenant() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION onboarding_steps_from_car() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION onboarding_steps_from_reservation() FROM PUBLIC, anon, authenticated;

-- Backfill from what accounts already have. cars and tenants keep no change
-- dates, so those steps get reached_at NULL ("before tracking"); the first
-- booking uses the reservation's own created_at.
INSERT INTO tenant_onboarding_steps (tenant_id, step, reached_at)
SELECT t.id, 'company_details', NULL::timestamptz FROM tenants t
 WHERE coalesce(btrim(t.company_phone), '') <> ''
    OR coalesce(btrim(t.company_address), '') <> ''
    OR coalesce(btrim(t.whatsapp_phone), '') <> ''
UNION ALL
SELECT t.id, 'branding', NULL::timestamptz FROM tenants t
 WHERE coalesce(btrim(t.logo_url), '') <> ''
UNION ALL
SELECT t.id, 'payments', NULL::timestamptz FROM tenants t
 WHERE coalesce(t.stripe_account_id, '') <> '' OR coalesce(t.square_merchant_id, '') <> ''
UNION ALL
SELECT DISTINCT c.tenant_id, 'first_car', NULL::timestamptz FROM cars c
 WHERE c.tenant_id IS NOT NULL AND NOT c.is_sample
UNION ALL
SELECT DISTINCT c.tenant_id, 'site_live', NULL::timestamptz FROM cars c
 WHERE c.tenant_id IS NOT NULL AND NOT c.is_sample
   AND c.status IN ('available', 'active') AND NOT c.hide_from_site
UNION ALL
SELECT r.tenant_id, 'first_booking', min(r.created_at) FROM reservations r
  LEFT JOIN cars c ON c.id = r.car_id
 WHERE r.tenant_id IS NOT NULL AND NOT coalesce(c.is_sample, false)
 GROUP BY r.tenant_id
ON CONFLICT (tenant_id, step) DO NOTHING;

-- Answers to "What's holding you back?" from the activation emails.
CREATE TABLE IF NOT EXISTS onboarding_feedback (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  reason     text NOT NULL CHECK (reason IN ('no_time','how_to','missing_feature','price','just_looking','other')),
  comment    text CHECK (comment IS NULL OR char_length(comment) <= 2000),
  source     text NOT NULL DEFAULT 'nudge' CHECK (source IN ('nudge','reminder')),
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE onboarding_feedback IS
  'Why a new account has not finished setup, answered from the first-car activation emails. Written by the server (service role) after checking a signed link.';

CREATE INDEX IF NOT EXISTS onboarding_feedback_tenant_idx ON onboarding_feedback (tenant_id, created_at DESC);

ALTER TABLE onboarding_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS superuser_onboarding_feedback_select ON onboarding_feedback;
CREATE POLICY superuser_onboarding_feedback_select ON onboarding_feedback
  FOR SELECT USING ((SELECT is_superuser()));

REVOKE ALL ON onboarding_feedback FROM anon;
REVOKE INSERT, UPDATE, DELETE ON onboarding_feedback FROM authenticated;
