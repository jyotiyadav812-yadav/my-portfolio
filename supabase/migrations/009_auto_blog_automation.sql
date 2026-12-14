-- Auto-blog automation: new fields, scheduled status, and notifications table

-- Allow the 'scheduled' status used by the auto-blog scheduler.
alter table public.blogs drop constraint if exists blogs_status_check;
alter table public.blogs add constraint blogs_status_check
  check (status in ('draft', 'scheduled', 'published'));

-- Add auto-publish fields to blogs table
alter table public.blogs
add column if not exists auto_published boolean not null default false,
add column if not exists needs_review boolean not null default false,
add column if not exists seo_checks jsonb not null default '[]'::jsonb;

-- Index for scheduled posts
create index if not exists blogs_scheduled_published_at_idx
  on public.blogs (status, published_at)
  where status = 'scheduled';

-- Notifications table for admin alerts
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  message text not null,
  type text not null check (type in ('blog_scheduled', 'blog_needs_review', 'blog_published', 'system')),
  related_id bigint references public.blogs(id) on delete set null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

drop policy if exists "notifications admin select" on public.notifications;
create policy "notifications admin select" on public.notifications
  for select to authenticated using (public.is_admin());

drop policy if exists "notifications admin insert" on public.notifications;
create policy "notifications admin insert" on public.notifications
  for insert to authenticated with check (public.is_admin());

drop policy if exists "notifications admin update" on public.notifications;
create policy "notifications admin update" on public.notifications
  for update to authenticated using (public.is_admin());

drop policy if exists "notifications admin delete" on public.notifications;
create policy "notifications admin delete" on public.notifications
  for delete to authenticated using (public.is_admin());

grant select, insert, update, delete on public.notifications to authenticated;

create index if not exists notifications_created_at_idx
  on public.notifications (created_at desc);

create index if not exists notifications_read_idx
  on public.notifications (read);

-- Site content key for blog automation settings.
-- do nothing on conflict so re-running the migration never resets the admin toggle.
insert into public.site_content (key, value)
values ('blog_automation', '{"auto_publish_enabled": false, "paused_until": null}'::jsonb)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
