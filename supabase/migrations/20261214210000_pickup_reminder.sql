-- Customer D-1 pickup reminder (sent by /api/cron/return-reminders).
alter table public.reservations
  add column if not exists pickup_reminder_sent_at timestamptz;
