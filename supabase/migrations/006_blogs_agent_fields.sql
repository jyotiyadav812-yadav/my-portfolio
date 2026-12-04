-- Step 1: Add missing fields to blogs table for Blog Agent (target: 25 fields)
-- Current fields: id, title, slug, short_description, content, image_url, category,
--   status, published_at, font_family, font_size, text_color, custom_fields,
--   sort_order, created_at, updated_at  (= 16 fields)
-- Adding: meta_title, meta_description, hide_from_google, canonical_url, author_name,
--   reading_time, faqs, related_links, internal_links, ai_outline, ai_full_content,
--   ai_seo_fields, facts_checked, image_alt_text  (= 14 new fields, total = 30)

alter table public.blogs add column if not exists meta_title text;
alter table public.blogs add column if not exists meta_description text;
alter table public.blogs add column if not exists hide_from_google boolean default false;
alter table public.blogs add column if not exists canonical_url text;
alter table public.blogs add column if not exists author_name text default 'Jyoti Yadav';
alter table public.blogs add column if not exists reading_time text;
alter table public.blogs add column if not exists faqs jsonb not null default '[]'::jsonb;
alter table public.blogs add column if not exists related_links jsonb not null default '[]'::jsonb;
alter table public.blogs add column if not exists internal_links jsonb not null default '[]'::jsonb;
alter table public.blogs add column if not exists ai_outline text;
alter table public.blogs add column if not exists ai_full_content text;
alter table public.blogs add column if not exists ai_seo_fields jsonb not null default '{}'::jsonb;
alter table public.blogs add column if not exists facts_checked boolean default false;
alter table public.blogs add column if not exists image_alt_text text;

-- RLS: public can read only status = 'published'. hide_from_google is NOT in RLS;
-- it is used only on the blog page (<meta name="robots" content="noindex">) and sitemap.
drop policy if exists "blogs public select" on public.blogs;
create policy "blogs public select" on public.blogs
  for select to anon
  using (status = 'published');

drop policy if exists "blogs admin select" on public.blogs;
create policy "blogs admin select" on public.blogs
  for select to authenticated using (public.is_admin());

drop policy if exists "blogs admin insert" on public.blogs;
create policy "blogs admin insert" on public.blogs
  for insert to authenticated with check (public.is_admin());

drop policy if exists "blogs admin update" on public.blogs;
create policy "blogs admin update" on public.blogs
  for update to authenticated using (public.is_admin());

drop policy if exists "blogs admin delete" on public.blogs;
create policy "blogs admin delete" on public.blogs
  for delete to authenticated using (public.is_admin());

grant select on public.blogs to anon, authenticated;
grant insert, update, delete on public.blogs to authenticated;

notify pgrst, 'reload schema';
