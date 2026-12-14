-- Tenant activity: which companies actually use the dashboard, and when.
--
-- tenants.last_seen_at existed but nothing ever wrote it (NULL for every
-- tenant on 2026-12-14). The dashboard now calls /api/activity when a team
-- member opens it or moves between pages; that route calls
-- record_tenant_activity() below. Superuser visits are never recorded.
--
-- Writes are throttled: at most one per tenant every 10 minutes, so a busy
-- dashboard costs one small UPDATE + upsert per 10 minutes, not per page.
--
-- tenant_activity_days keeps one row per tenant per day (America/New_York):
-- first/last visit that day and how many 10-minute-apart sessions it had.

CREATE TABLE IF NOT EXISTS tenant_activity_days (
  tenant_id      uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  day            date NOT NULL,
  first_seen_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now(),
  sessions       integer NOT NULL DEFAULT 1 CHECK (sessions >= 1),
  PRIMARY KEY (tenant_id, day)
);

CREATE INDEX IF NOT EXISTS tenant_activity_days_day_idx ON tenant_activity_days (day);

ALTER TABLE tenant_activity_days ENABLE ROW LEVEL SECURITY;

-- Only the platform superuser reads it (admin Tenants page). Tenants never
-- read or write it directly; the server writes it with the service role.
DROP POLICY IF EXISTS superuser_tenant_activity_days_select ON tenant_activity_days;
CREATE POLICY superuser_tenant_activity_days_select ON tenant_activity_days
  FOR SELECT USING ((SELECT is_superuser()));

REVOKE ALL ON tenant_activity_days FROM anon;
REVOKE INSERT, UPDATE, DELETE ON tenant_activity_days FROM authenticated;

-- Records one visit. Returns true when it wrote, false when throttled.
CREATE OR REPLACE FUNCTION record_tenant_activity(p_tenant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now     timestamptz := now();
  v_day     date := (v_now AT TIME ZONE 'America/New_York')::date;
  v_updated integer;
BEGIN
  UPDATE tenants
     SET last_seen_at = v_now
   WHERE id = p_tenant_id
     AND (last_seen_at IS NULL OR last_seen_at < v_now - interval '10 minutes');
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    RETURN false;
  END IF;

  INSERT INTO tenant_activity_days (tenant_id, day, first_seen_at, last_seen_at, sessions)
  VALUES (p_tenant_id, v_day, v_now, v_now, 1)
  ON CONFLICT (tenant_id, day) DO UPDATE
     SET last_seen_at = EXCLUDED.last_seen_at,
         sessions     = tenant_activity_days.sessions + 1;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION record_tenant_activity(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION record_tenant_activity(uuid) TO service_role;

-- Per-tenant summary for the admin Tenants page (one row per active tenant,
-- so it never runs into the API's 1000-row limit).
CREATE OR REPLACE FUNCTION get_tenant_activity_summary()
RETURNS TABLE (tenant_id uuid, active_days_7 integer, active_days_30 integer, sessions_30 integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT a.tenant_id,
         (count(*) FILTER (WHERE a.day > (now() AT TIME ZONE 'America/New_York')::date - 7))::integer,
         (count(*))::integer,
         (sum(a.sessions))::integer
    FROM tenant_activity_days a
   WHERE a.day > (now() AT TIME ZONE 'America/New_York')::date - 30
   GROUP BY a.tenant_id;
$$;

REVOKE ALL ON FUNCTION get_tenant_activity_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_tenant_activity_summary() TO authenticated, service_role;

-- Starting point so the column isn't empty on day one: the latest sign-in of
-- any non-superuser member. A sign-in is a visit, so this is never later than
-- the truth; from now on real visits keep it current.
UPDATE tenants t
   SET last_seen_at = s.last_sign_in
  FROM (
    SELECT p.tenant_id, max(u.last_sign_in_at) AS last_sign_in
      FROM profiles p
      JOIN auth.users u ON u.id = p.id
     WHERE p.tenant_id IS NOT NULL
       AND p.role IS DISTINCT FROM 'superuser'
     GROUP BY p.tenant_id
  ) s
 WHERE t.id = s.tenant_id
   AND t.last_seen_at IS NULL
   AND s.last_sign_in IS NOT NULL;
