-- Keep cron.job_run_details bounded.
--
-- pg_cron never prunes its own run history. By 2026-12-02 the table held
-- ~343k rows (261 MB, since April) and had never been vacuumed/analyzed, so
-- every pg_cron bookkeeping write averaged ~230 ms (some ~6 s). Under any
-- extra DB load the launcher could not start jobs in time and runs failed
-- with "job startup timeout" for hours at a time (Nov 8, Nov 11-14,
-- Dec 1-2). The one-off purge was run manually; this job keeps it at 7 days.
--
-- 7 days still covers cron_health_check's 26h lookback with lots of margin.
-- Deletes in bounded batches so a backlog never trips statement_timeout.

select cron.unschedule('cron-history-cleanup')
where exists (select 1 from cron.job where jobname = 'cron-history-cleanup');

select cron.schedule(
  'cron-history-cleanup',
  '30 4 * * *',
  $$
  delete from cron.job_run_details
  where runid in (
    select runid from cron.job_run_details
    where coalesce(end_time, start_time) < now() - interval '7 days'
    limit 20000
  );
  $$
);
