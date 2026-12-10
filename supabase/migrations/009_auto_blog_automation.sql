uto-blog automation: new fields and notifications table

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

-- Trigger for updated_at
drop trigger if exists notifications_set_updated_at on public.notifications;
create trigger notifications_set_updated_at
before update on public.notifications
for each row execute function public.set_updated_at();

-- Site content key for blog automation settings
insert into public.site_content (key, value)
values ('blog_automation', '{"auto_publish_enabled": false, "paused_until": null}'::jsonb)
on conflict (key) do update set value = excluded.value;

notify pgrst, 'reload schema';-- A