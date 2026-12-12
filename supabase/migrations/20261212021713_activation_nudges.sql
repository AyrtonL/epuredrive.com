-- "Add your first car" emails for accounts that signed up but never added a car
-- (see app/api/cron/activation-nudges). One nudge 2–14 days after signup and
-- one reminder a week later; accounts older than that are never emailed.
ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS activation_email_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS activation_reminder_sent_at timestamptz;

COMMENT ON COLUMN tenants.activation_email_sent_at IS
  'When the "add your first car" nudge was sent. NULL = not sent / not needed.';
COMMENT ON COLUMN tenants.activation_reminder_sent_at IS
  'When the one follow-up to the first-car nudge was sent. NULL = not sent / not needed.';

select cron.schedule(
  'activation-nudges',
  '30 15 * * *',
  $$
  select net.http_post(
    url := 'https://epuredrive.com/api/cron/activation-nudges',
    headers := jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='cron_secret')),
    timeout_milliseconds := 55000);
  $$
);
