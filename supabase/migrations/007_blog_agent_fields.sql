-- Step 2: Add Blog Agent fields to blogs table
-- New fields: focus_keyword, experience_notes, target_reader, language,
--   facts_to_check, tags

alter table public.blogs add column if not exists focus_keyword text;
alter table public.blogs add column if not exists experience_notes jsonb not null default '[]'::jsonb;
alter table public.blogs add column if not exists target_reader text;
alter table public.blogs add column if not exists language text default 'English' check (language in ('English', 'Hindi', 'Hinglish'));
alter table public.blogs add column if not exists facts_to_check jsonb not null default '[]'::jsonb;
alter table public.blogs add column if not exists tags jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';
