-- Step 1: Add SEO Score fields to blogs table
-- New fields: faqs, image_source, facts_checked_box

alter table public.blogs add column if not exists faqs jsonb not null default '[]'::jsonb;
alter table public.blogs add column if not exists image_source text;
alter table public.blogs add column if not exists facts_checked_box boolean not null default false;

notify pgrst, 'reload schema';
