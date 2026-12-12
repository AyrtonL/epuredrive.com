-- Database tidy-ups from the Supabase advisors and the cron history.
--
-- 1. Indexes for foreign keys that had none (faster deletes of cars, tenants
--    and recurring expenses, and faster per-tenant telematics reads).
-- 2. rate_limit_entries policy reads the role once per query, not per row.
-- 3. consignment_owners gets the tenant foreign key it never had, so deleting
--    a company removes its owners instead of leaving them behind.
-- 4. The cron watchdog also checks activation-nudges and domain-aliases.
-- 5. Frequent cron jobs move off minutes :00 and :30, where up to seven jobs
--    started together and some failed with "job startup timeout".

-- 1 ── Foreign key indexes ───────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS recurring_expenses_car_id_idx
  ON public.recurring_expenses (car_id);
CREATE INDEX IF NOT EXISTS transactions_recurring_expense_id_idx
  ON public.transactions (recurring_expense_id);
CREATE INDEX IF NOT EXISTS telematics_positions_car_id_idx
  ON public.telematics_positions (car_id);
-- Leads with tenant_id, so it covers the tenant foreign key and the
-- per-tenant "since" reads in lib/telematics/kpi.ts.
CREATE INDEX IF NOT EXISTS telematics_positions_tenant_recorded_at_idx
  ON public.telematics_positions (tenant_id, recorded_at);

-- 2 ── rate_limit_entries: evaluate auth.role() once ─────────────────────────
DROP POLICY IF EXISTS "Service role only" ON public.rate_limit_entries;
CREATE POLICY "Service role only" ON public.rate_limit_entries
  FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

-- 3 ── consignment_owners → tenants ───────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.consignment_owners'::regclass
      AND conname = 'consignment_owners_tenant_id_fkey'
  ) THEN
    ALTER TABLE public.consignment_owners
      ADD CONSTRAINT consignment_owners_tenant_id_fkey
      FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 4 ── Watchdog: register the newer daily/hourly jobs ─────────────────────────
DO $$
DECLARE
  def text := pg_get_functiondef('public.cron_health_check'::regproc);
BEGIN
  IF position('''activation-nudges''' in def) = 0 THEN
    def := replace(def, '(''daily-schedule'', 1800),',
      '(''activation-nudges'', 1800),' || chr(10) || '      (''daily-schedule'', 1800),');
  END IF;
  IF position('''domain-aliases''' in def) = 0 THEN
    def := replace(def, '(''document-expiry'', 1800),',
      '(''document-expiry'', 1800),' || chr(10) || '      (''domain-aliases'', 150),');
  END IF;
  EXECUTE def;
END $$;

-- 5 ── Stagger the frequent jobs ────────────────────────────────────────────
-- Same frequency, different minutes. stripe-sync-worker stays every 2 minutes.
DO $$
BEGIN
  PERFORM cron.alter_job(jobid, schedule := '13,43 * * * *')       FROM cron.job WHERE jobname = 'sync-ical';
  PERFORM cron.alter_job(jobid, schedule := '7,22,37,52 * * * *')  FROM cron.job WHERE jobname = 'poll-turo-emails';
  PERFORM cron.alter_job(jobid, schedule := '4-59/5 * * * *')      FROM cron.job WHERE jobname = 'telematics-sync';
END $$;
