-- Auto-blog scheduler cron job
-- Run in Supabase SQL Editor AFTER deploying the Edge Function
-- Replace YOUR_PROJECT_REF and YOUR_ANON_KEY with actual values
-- CRON_SECRET must match the CRON_SECRET env var set in Supabase Dashboard > Edge Functions

-- Enable pg_cron extension (run once)
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Schedule: Every Monday, Wednesday, Friday at 9:00 AM IST (03:30 UTC)
-- Adjust cron expression as needed
select cron.schedule(
  'auto-blog-scheduler',
  '30 3 * * 1,3,5',  -- 9:00 AM IST = 03:30 UTC, Mon/Wed/Fri
  $$
  select net.http_post(
    url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/auto-blog-scheduler',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer YOUR_ANON_KEY", "x-cron-secret": "CRON_SECRET_PLACEHOLDER"}'::jsonb,
    body := '{"action": "run_scheduled"}'::jsonb
  );
  $$
);

-- To unschedule later:
-- select cron.unschedule('auto-blog-scheduler');

-- To view scheduled jobs:
-- select * from cron.job;

-- To view job run details:
-- select * from cron.job_run_details order by start_time desc limit 10;