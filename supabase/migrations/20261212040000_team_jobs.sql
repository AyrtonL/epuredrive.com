-- Team jobs: the day's handoffs, returns and cleanings, each with who does it
-- and whether it is done. The jobs themselves come from reservations; a row
-- here only exists once someone assigns a job or marks it done.
--
-- kind         'pickup' (handoff or delivery), 'return', 'cleaning' (after a return)
-- job_date     the day of the job (pickup_date or return_date)
-- assigned_to  team member (profiles.id); NULL = nobody yet
-- done_at/by   when and by whom it was marked done; NULL = not done

CREATE TABLE IF NOT EXISTS team_jobs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  reservation_id  uuid NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  kind            text NOT NULL CHECK (kind IN ('pickup', 'return', 'cleaning')),
  job_date        date NOT NULL,
  assigned_to     uuid REFERENCES profiles(id) ON DELETE SET NULL,
  done_at         timestamptz,
  done_by         uuid REFERENCES profiles(id) ON DELETE SET NULL,
  note            text CHECK (note IS NULL OR length(note) <= 500),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reservation_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_team_jobs_tenant_date ON team_jobs (tenant_id, job_date);
CREATE INDEX IF NOT EXISTS idx_team_jobs_assigned_to ON team_jobs (assigned_to);
CREATE INDEX IF NOT EXISTS idx_team_jobs_done_by ON team_jobs (done_by);

ALTER TABLE team_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS team_jobs_tenant ON team_jobs;
CREATE POLICY team_jobs_tenant ON team_jobs
  FOR ALL TO authenticated
  USING (tenant_id = (SELECT current_tenant_id()))
  WITH CHECK (tenant_id = (SELECT current_tenant_id()));

DROP POLICY IF EXISTS superuser_team_jobs_all ON team_jobs;
CREATE POLICY superuser_team_jobs_all ON team_jobs
  FOR ALL TO authenticated
  USING ((SELECT is_superuser()));

COMMENT ON TABLE team_jobs IS 'Who does each handoff, return and cleaning, and whether it is done. Jobs come from reservations.';
