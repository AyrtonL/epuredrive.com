-- Hourly check that every company's {slug}.epuredrive.com is registered on
-- Netlify (see app/api/cron/domain-aliases). Two sign-ups close together could
-- drop one another's subdomain, leaving that booking site on Netlify's
-- "Site not found". Same pattern as the other pg_cron → /api/cron jobs.
select cron.schedule(
  'domain-aliases',
  '17 * * * *',
  $$
  select net.http_post(
    url := 'https://epuredrive.com/api/cron/domain-aliases',
    headers := jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='cron_secret')),
    timeout_milliseconds := 55000);
  $$
);
