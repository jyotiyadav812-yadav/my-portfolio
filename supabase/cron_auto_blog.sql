-- Auto-blog scheduler cron job
-- Run in Supabase SQL Editor AFTER deploying the Edge Function.
-- CRON_SECRET here MUST match the CRON_SECRET env var set in
-- Supabase Dashboard > Edge Functions > Secrets.

-- Enable pg_cron + pg_net extensions (run once)
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Replace CRON_SECRET_PLACEHOLDER below with your real CRON_SECRET
-- (generate one with: openssl rand -hex 16).
-- Remove any existing job with the same name before re-scheduling.
select cron.unschedule('auto-blog-scheduler')
where exists (select 1 from cron.job where jobname = 'auto-blog-scheduler');

-- Schedule: Every Monday, Wednesday, Friday at 9:00 AM IST (03:30 UTC)
select cron.schedule(
  'auto-blog-scheduler',
  '30 3 * * 1,3,5',  -- 9:00 AM IST = 03:30 UTC, Mon/Wed/Fri
  $$
  select net.http_post(
    url := 'https://ytifshsbiqtntgjshqpm.supabase.co/functions/v1/auto-blog-scheduler',
    headers := '{"Content-Type": "application/json", "apikey": "sb_publishable_G9RXhsTAqSDPOIs0Sbbe3g_THoGdzJc", "Authorization": "Bearer sb_publishable_G9RXhsTAqSDPOIs0Sbbe3g_THoGdzJc", "x-cron-secret": "a91f4c7e2b8d5036fe1c9a74d2b60e85"}'::jsonb,
    body := '{"action": "run_scheduled"}'::jsonb
  );
  $$
);

-- If the function rejects the request with 401, redeploy it with JWT verification
-- disabled (the x-cron-secret check still protects it), or use your legacy anon JWT.

-- To unschedule later:
-- select cron.unschedule('auto-blog-scheduler');

-- To view scheduled jobs:
-- select * from cron.job;

-- To view job run details:
-- select * from cron.job_run_details order by start_time desc limit 10;
