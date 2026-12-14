create table if not exists public.site_settings (
  id int primary key default 1,
  site_name text,
  logo_url text,
  hero_title text,
  hero_subtitle text,
  hero_image_url text,
  hero_button_text text,
  hero_button_link text,
  constraint site_settings_single_row check (id = 1)
);

insert into public.site_settings (id, site_name, hero_title)
values (1, 'My Site', 'Welcome')
on conflict (id) do nothing;

create table if not exists public.nav_links (
  id bigint generated always as identity primary key,
  label text not null,
  url text not null,
  sort_order int default 0,
  is_visible boolean default true
);

create table if not exists public.tools (
  id bigint generated always as identity primary key,
  name text not null,
  icon_url text,
  sort_order int default 0
);

create table if not exists public.projects (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  image_url text,
  link text,
  sort_order int default 0,
  gradient text default '#8B5CF6,#67DDF5',
  emoji text default '✦',
  created_at timestamptz default now()
);

create table if not exists public.features (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  icon_url text,
  sort_order int default 0
);

create table if not exists public.footer_links (
  id bigint generated always as identity primary key,
  label text not null,
  url text not null,
  sort_order int default 0
);

create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'admin_users_email_not_empty'
      and conrelid = 'public.admin_users'::regclass
  ) then
    delete from public.admin_users where email = '';
    alter table public.admin_users
      add constraint admin_users_email_not_empty check (email <> '');
  end if;
end $$;

alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "admin_users admin select" on public.admin_users;
create policy "admin_users admin select" on public.admin_users
  for select to authenticated using (public.is_admin());

drop policy if exists "admin_users admin insert" on public.admin_users;
create policy "admin_users admin insert" on public.admin_users
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admin_users admin delete" on public.admin_users;
create policy "admin_users admin delete" on public.admin_users
  for delete to authenticated
  using (
    public.is_admin()
    and lower(email) <> lower(coalesce(auth.jwt() ->> 'email', ''))
  );

grant select, insert, delete on public.admin_users to authenticated;

insert into public.admin_users (email)
select email from auth.users
where email is not null and email <> ''
order by created_at desc
limit 1
on conflict (email) do nothing;

insert into public.admin_users (email)
values ('jyotiiyadav812@gmail.com')
on conflict (email) do nothing;

do $$
declare t text;
begin
  foreach t in array array['site_settings','nav_links','tools','projects','blogs','features','footer_links']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "public read" on %I', t);
    execute format('create policy "public read" on %I for select using (true)', t);
    execute format('drop policy if exists "admin insert" on %I', t);
    execute format('create policy "admin insert" on %I for insert with check (public.is_admin())', t);
    execute format('drop policy if exists "admin update" on %I', t);
    execute format('create policy "admin update" on %I for update using (public.is_admin())', t);
    execute format('drop policy if exists "admin delete" on %I', t);
    execute format('create policy "admin delete" on %I for delete using (public.is_admin())', t);
    execute format('grant select on %I to anon, authenticated', t);
    execute format('grant insert, update, delete on %I to authenticated', t);
  end loop;
end $$;

create table if not exists public.site_content (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz default now()
);

alter table public.site_content enable row level security;
alter table public.messages enable row level security;

drop policy if exists "site_content public select" on public.site_content;
create policy "site_content public select" on public.site_content
  for select using (true);
drop policy if exists "site_content admin insert" on public.site_content;
create policy "site_content admin insert" on public.site_content
  for insert with check (public.is_admin());
drop policy if exists "site_content admin update" on public.site_content;
create policy "site_content admin update" on public.site_content
  for update using (public.is_admin());
drop policy if exists "site_content admin delete" on public.site_content;
create policy "site_content admin delete" on public.site_content
  for delete using (public.is_admin());
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;

drop policy if exists "messages public select" on public.messages;
drop policy if exists "messages admin select" on public.messages;
create policy "messages admin select" on public.messages
  for select to authenticated using (public.is_admin());
revoke select on public.messages from anon;
grant select on public.messages to authenticated;

drop policy if exists "messages admin insert" on public.messages;
drop policy if exists "messages public insert" on public.messages;
create policy "messages public insert" on public.messages
  for insert to anon, authenticated with check (true);
grant insert on public.messages to anon, authenticated;

drop policy if exists "messages admin update" on public.messages;
create policy "messages admin update" on public.messages
  for update to authenticated using (public.is_admin());
drop policy if exists "messages admin delete" on public.messages;
create policy "messages admin delete" on public.messages
  for delete to authenticated using (public.is_admin());
grant update, delete on public.messages to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists site_content_set_updated_at on public.site_content;
create trigger site_content_set_updated_at
before update on public.site_content
for each row execute function public.set_updated_at();

create or replace function public.limit_message_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    select count(*)
    from public.messages
    where lower(email) = lower(new.email)
      and created_at > now() - interval '1 minute'
  ) >= 3 then
    raise exception 'Too many messages. Please try again later.';
  end if;
  return new;
end;
$$;

drop trigger if exists messages_rate_limit on public.messages;
create trigger messages_rate_limit
before insert on public.messages
for each row execute function public.limit_message_rate();

insert into storage.buckets (id, name, public)
values ('site-images', 'site-images', true)
on conflict (id) do nothing;

drop policy if exists "site images public read" on storage.objects;
create policy "site images public read" on storage.objects
  for select using (bucket_id = 'site-images');

drop policy if exists "admin upload" on storage.objects;
create policy "admin upload" on storage.objects for insert
  with check (bucket_id = 'site-images' and public.is_admin());
drop policy if exists "admin update files" on storage.objects;
create policy "admin update files" on storage.objects for update
  using (bucket_id = 'site-images' and public.is_admin());
drop policy if exists "admin delete files" on storage.objects;
create policy "admin delete files" on storage.objects for delete
  using (bucket_id = 'site-images' and public.is_admin());

insert into public.site_content (key, value) values
  ('site', '{"name":"Jyoti Yadav","title":"Jyoti Yadav | Aspiring Web Developer & AI Tools Enthusiast","description":"Portfolio of Jyoti Yadav: aspiring web developer, AI tools enthusiast and digital creator.","logo_url":""}'::jsonb),
  ('nav', '{"items":[{"label":"Home","url":"#home","visible":true},{"label":"About","url":"#about","visible":true},{"label":"Skills","url":"#skills","visible":true},{"label":"AI Tools","url":"#aitools","visible":true},{"label":"Projects","url":"#projects","visible":true},{"label":"Blog","url":"#/blog","visible":true},{"label":"Education","url":"#education","visible":true},{"label":"Contact","url":"#contact","visible":true},{"label":"FAQ","url":"#faq","visible":true}]}'::jsonb),
  ('hero', '{"badge":"Digital Marketing with AI · Pursuing","greeting":"Hi,","name":"Jyoti Yadav","subtitle":"Frontend Developer","description":"I blend creativity with technology, building clean, responsive websites, exploring the latest AI tools and creating videos and digital content that tell great stories.","primary_text":"Explore My Work","primary_link":"#projects","secondary_text":"Let’s Connect","secondary_link":"#contact","tags":[{"label":"Frontend Development","color":"#8B5CF6"},{"label":"AI Tools & Prompt Engineering","color":"#67DDF5"},{"label":"Video Editing","color":"#FFB6D9"}],"image_url":""}'::jsonb),
  ('profile', '{"name":"Jyoti Yadav","headline":"Aspiring Web Developer & AI Tools Enthusiast","titles":["Frontend Developer","AI Tools Explorer","Creative Video Editor","Digital Marketing Enthusiast"],"about":"I am Jyoti Yadav, a curious learner exploring the space where *web development*, *AI tools* and *digital creativity* meet. I enjoy turning ideas into *clean, usable websites* and experimenting with *AI-assisted development*, and I am currently pursuing a *Digital Marketing with AI* course.","photo_url":"","photo_wide_url":"","caption":"💡 Better ideas, bigger goals","showcase_caption":"✨ Human creativity × AI"}'::jsonb),
  ('skills', '{"items":[{"name":"HTML","description":"Semantic, accessible markup","icon":"</>"},{"name":"CSS","description":"Layouts, styling & polish","icon":"✦"},{"name":"JavaScript","description":"Interactive basics","icon":"JS"},{"name":"Frontend Web Development","description":"Building responsive UIs","icon":"◧"},{"name":"AI Tools & Prompt Engineering","description":"Getting the best out of AI","icon":"AI"},{"name":"Video Editing","description":"Stories told in motion","icon":"▶"},{"name":"Graphic Designing","description":"Eye-catching visuals","icon":"◐"},{"name":"Digital Marketing","description":"Reaching the right audience","icon":"◎"},{"name":"SEO","description":"Helping sites get found","icon":"⌕"},{"name":"Content Creation","description":"Ideas turned into content","icon":"✎"},{"name":"Website Designing","description":"Clean, modern layouts","icon":"◈"},{"name":"Social Media Management","description":"Building a presence online","icon":"@"},{"name":"Creative Problem-Solving","description":"Fresh ideas for real challenges","icon":"✧"}],"soft_skills":["Time Management","Teamwork","Adaptability","Learning Ability"],"marquee":["Web Development","AI Tools","Video Editing","Digital Marketing","SEO","Content Creation","Graphic Designing","Social Media"]}'::jsonb),
  ('tools', '{"items":[{"name":"ChatGPT","description":"Conversational AI for brainstorming, writing and learning.","color":"#10A37F","logo_url":""},{"name":"Google Gemini","description":"Google’s multimodal AI for ideas, research and code.","color":"#9B72CB","logo_url":""},{"name":"Claude","description":"Thoughtful AI assistant for writing, analysis and coding.","color":"#D97757","logo_url":""},{"name":"Canva AI","description":"Design assistant for quick, beautiful visuals.","color":"#7D2AE8","logo_url":""},{"name":"Microsoft Copilot","description":"AI companion across Microsoft apps and the web.","color":"#2F8BFF","logo_url":""},{"name":"Perplexity AI","description":"Answer engine with sourced, up-to-date research.","color":"#20808D","logo_url":""},{"name":"GitHub Copilot","description":"AI pair programmer inside the code editor.","color":"#24292F","logo_url":""},{"name":"Google AI Studio","description":"Google’s playground for prototyping with Gemini and building AI apps.","color":"#4285F4","logo_url":""},{"name":"Suno AI","description":"Turns text prompts into full songs with vocals and music.","color":"#555566","logo_url":""},{"name":"ElevenLabs","description":"Realistic AI voiceovers, text-to-speech and voice tools.","color":"#25243A","logo_url":""},{"name":"CapCut","description":"Popular video editor with templates, effects and AI features.","color":"#444455","logo_url":""}],"showcase_title":"Where ideas meet intelligence","showcase_text":"AI isn’t a shortcut for me, it’s a creative co-pilot. I explore tools like ChatGPT, Gemini, Claude, Google AI Studio, Suno, ElevenLabs and CapCut to turn a spark of an idea into websites, music, voices and videos.","quote":"Tools change every day. Curiosity never goes out of style.","chips":["Ideate","Build","Create","Repeat"]}'::jsonb),
  ('education', '{"intro":"From school boards to AI-powered marketing, every step has added a new skill to my toolkit.","items":[{"title":"10th","place":"HBSE","year":"","score":79.8,"tag":"Foundation","tagline":"Where it all began","emoji":"📘","icon":"10","grow":"🌱","chips":[]},{"title":"12th (Arts)","place":"HBSE","year":"","score":90.2,"tag":"Higher Secondary","tagline":"Scoring higher, dreaming bigger","emoji":"📖","icon":"12","grow":"🌿","chips":["Arts stream"]},{"title":"Bachelor of Arts","place":"Kurukshetra University","year":"","score":60,"tag":"Graduation","tagline":"Broadening my horizons","emoji":"🎓","icon":"BA","grow":"🌳","chips":[]},{"title":"Digital Marketing with AI","place":"Course","year":"","score":null,"tag":"Present","tagline":"Where marketing meets AI","emoji":"📈","icon":"AI","grow":"🌸","chips":["Digital Marketing","AI Tools"]}]}'::jsonb),
  ('faq', '{"items":[{"icon":"👋","question":"Who is Jyoti Yadav?","answer":"I am an aspiring web developer, AI tools enthusiast and digital creator. I am currently pursuing a Digital Marketing with AI course and love turning ideas into clean, usable websites."},{"icon":"🛠️","question":"What skills do you have?","answer":"HTML, CSS and JavaScript basics, frontend development and website designing, plus video editing, graphic designing, SEO, digital marketing, content creation, social media management and AI tools & prompt engineering."},{"icon":"🤖","question":"Which AI tools do you use?","answer":"I explore ChatGPT, Gemini, Claude, Google AI Studio, Canva AI, Suno AI, ElevenLabs, CapCut, Microsoft Copilot, Perplexity and GitHub Copilot to ideate, build and create faster."},{"icon":"🎮","question":"What projects have you worked on?","answer":"A 3D Road Runner game made with Google AI Studio, an AI Student Career Agent (concept) and a website for a Common Service Centre (CSC). You can find them in the Projects section."},{"icon":"🎓","question":"What is your educational background?","answer":"10th from HBSE with 79.8%, 12th (Arts) from HBSE with 90.2%, a Bachelor of Arts from Kurukshetra University with 60%, and I am now pursuing Digital Marketing with AI."},{"icon":"📚","question":"What are you learning right now?","answer":"Digital Marketing with AI is my current course, and I keep practising web development and AI-assisted development alongside it."},{"icon":"📬","question":"How can I contact you?","answer":"Email me, call me, or message me on LinkedIn, GitHub or Instagram. All the links are in the Contact section and the footer."}]}'::jsonb),
  ('contact', '{"email":"jyotiiyadav812@gmail.com","phone":"+91 93506 06197","linkedin":"https://www.linkedin.com/in/jyoti-yadav-b5b2a743a","github":"https://github.com/jyotiyadav812-yadav","instagram":"https://www.instagram.com/yadavjyoti812","intro":"Have an idea or opportunity? I’d love to hear from you.","form_note":"Fill this in and your message will be saved. Your email app can also open with a copy ready to send."}'::jsonb),
  ('footer', '{"tagline":"Aspiring web developer, AI tools explorer and digital creator.","copyright":"Jyoti Yadav. All rights reserved.","credit":"Designed with creativity by Jyoti Yadav","logo_url":"","cta_title":"Have an idea or opportunity?","cta_text":"Let’s connect and create something great together.","links":[{"label":"About","url":"#about"},{"label":"Skills","url":"#skills"},{"label":"AI Tools","url":"#aitools"},{"label":"Projects","url":"#projects"},{"label":"Education","url":"#education"},{"label":"Contact","url":"#contact"},{"label":"FAQ","url":"#faq"}],"expertise":["Frontend Development","AI Tools & Prompt Engineering","Video Editing","Digital Marketing"]}'::jsonb),
  ('style', '{"font":"Plus Jakarta Sans","primary":"#8B5CF6","accent":"#67DDF5"}'::jsonb)
on conflict (key) do nothing;

alter table public.projects add column if not exists gradient text default '#8B5CF6,#67DDF5';
alter table public.projects add column if not exists emoji text default '✦';

insert into public.projects (title, description, gradient, emoji, link, sort_order)
select v.title, v.description, v.gradient, v.emoji, v.link, v.sort_order
from (values
  ('3D Road Runner Game'::text, 'A 3D endless-runner game created with Google AI Studio.'::text, '#8B5CF6,#67DDF5'::text, '🎮'::text, ''::text, 1::int),
  ('AI Student Career Agent', 'A concept for an AI agent that helps students explore career paths.', '#B69CFF,#FFD6EA', '🧭', '', 2),
  ('CSC Centre Website', 'A website for a Common Service Centre, built with a modern React stack.', '#67DDF5,#B69CFF', '🌐', '', 3)
) as v(title, description, gradient, emoji, link, sort_order)
where not exists (select 1 from public.projects);

create table if not exists public.blogs (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null,
  content text,
  image_url text,
  category text default 'General',
  slug text not null unique,
  sort_order int default 0,
  is_published boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

do $$
declare t text := 'blogs';
begin
  execute format('alter table %I enable row level security', t);
  execute format('drop policy if exists "public read" on %I', t);
  execute format('create policy "public read" on %I for select using (is_published = true)', t);
  execute format('drop policy if exists "admin insert" on %I', t);
  execute format('create policy "admin insert" on %I for insert with check (public.is_admin())', t);
  execute format('drop policy if exists "admin update" on %I', t);
  execute format('create policy "admin update" on %I for update using (public.is_admin())', t);
  execute format('drop policy if exists "admin delete" on %I', t);
  execute format('create policy "admin delete" on %I for delete using (public.is_admin())', t);
  execute format('grant select on %I to anon, authenticated', t);
  execute format('grant insert, update, delete on %I to authenticated', t);
end $$;

insert into public.blogs (title, description, content, image_url, category, slug, sort_order, is_published)
select v.title, v.description, v.content, v.image_url, v.category, v.slug, v.sort_order, true
from (values
  ('How I Built My Portfolio with AI Tools'::text, 'Sharing my journey of building this portfolio website using AI-assisted development.'::text, '<p>Building a portfolio from scratch felt overwhelming at first. But with AI tools like ChatGPT, GitHub Copilot, and Cursor, the process became much smoother. In this post, I’ll walk you through my tech stack, the AI workflow I used, and what I learned along the way.</p><p>Key takeaway: AI doesn’t replace developers — it amplifies them.</p>'::text, ''::text, 'Development'::text, 'how-i-built-my-portfolio-with-ai-tools'::text, 1::int, true),
  ('Top 5 AI Tools for Developers in 2024'::text, 'My favorite AI tools that help me code faster, design better, and stay productive.'::text, '<p>AI tools have become essential in my daily workflow. From code generation to debugging, here are the top 5 tools I rely on:</p><ol><li>ChatGPT — for brainstorming and writing boilerplate code</li><li>GitHub Copilot — AI pair programmer inside the editor</li><li>Claude — for thoughtful analysis and refactoring</li><li>Google AI Studio — for prototyping with Gemini</li><li>Perplexity AI — for research-backed answers</li></ol>'::text, ''::text, 'AI Tools'::text, 'top-5-ai-tools-for-developers-2024'::text, 2::int, true),
  ('My Digital Marketing with AI Course Experience'::text, 'What I’m learning in my current Digital Marketing with AI course and how it’s changing my approach.'::text, '<p>I’m currently pursuing a Digital Marketing with AI course, and it’s been eye-opening. Combining traditional marketing concepts with AI-powered tools opens up so many possibilities — from automated content generation to predictive analytics.</p><p>Here’s what I’ve learned so far and how I’m applying it to my own projects.</p>'::text, ''::text, 'Learning'::text, 'my-digital-marketing-with-ai-course-experience'::text, 3::int, true),
  ('Video Editing Tips for Content Creators'::text, 'Simple editing techniques that make your videos stand out without expensive gear.'::text, '<p>You don’t need a Hollywood budget to create great videos. With tools like CapCut and a few editing tricks, you can produce content that looks professional and engages your audience.</p><p>In this post, I share my go-to editing workflow, favorite transitions, and how to add AI voiceovers using ElevenLabs.</p>'::text, ''::text, 'Video Editing'::text, 'video-editing-tips-for-content-creators'::text, 4::int, true),
  ('Why I Chose Frontend Development'::text, 'The story behind my decision to focus on frontend development and building user interfaces.'::text, '<p>Frontend development is where creativity meets code. I love seeing ideas come to life on the screen, and there’s something satisfying about building interfaces that people actually interact with.</p><p>Here’s why I chose this path and what keeps me motivated every day.</p>'::text, ''::text, 'Career'::text, 'why-i-chose-frontend-development'::text, 5::int, true),
  ('SEO Basics Every Developer Should Know'::text, 'Search engine optimization isn’t just for marketers — developers need it too.'::text, '<p>Good SEO starts with clean code. Semantic HTML, proper meta tags, fast loading times, and mobile responsiveness all play a role in how your site ranks. In this post, I cover the SEO fundamentals every frontend developer should implement.</p>'::text, ''::text, 'SEO'::text, 'seo-basics-every-developer-should-know'::text, 6::int, true),
  ('Content Creation with AI: My Workflow'::text, 'How I use AI to ideate, write, design, and publish content faster.'::text, '<p>Content creation used to take hours. With AI, I can go from idea to published post in a fraction of the time. Here’s my end-to-end workflow using tools like ChatGPT, Canva AI, and Suno AI.</p>'::text, ''::text, 'Content Creation'::text, 'content-creation-with-ai-my-workflow'::text, 7::int, true)
) as v(title, description, content, image_url, category, slug, sort_order, is_published)
where not exists (select 1 from public.blogs);

alter table public.site_settings add column if not exists seo_title text;
alter table public.site_settings add column if not exists seo_description text;
alter table public.site_settings add column if not exists og_image_url text;
alter table public.site_settings add column if not exists keywords text;

insert into public.site_settings (id, seo_title, seo_description, og_image_url, keywords)
values (
  1,
  'Jyoti Yadav | Aspiring Web Developer & AI Tools Enthusiast',
  'Portfolio of Jyoti Yadav: aspiring web developer, AI tools enthusiast and digital creator.',
  'https://jyotiyadav812-yadav.github.io/my-portfolio/ogimage.png',
  'Jyoti Yadav, web developer, frontend developer, AI tools, digital marketing, video editing, SEO'
)
on conflict (id) do update
  set seo_title = coalesce(public.site_settings.seo_title, excluded.seo_title),
      seo_description = coalesce(public.site_settings.seo_description, excluded.seo_description),
      og_image_url = coalesce(public.site_settings.og_image_url, excluded.og_image_url),
      keywords = coalesce(public.site_settings.keywords, excluded.keywords);

-- Blog CMS: posts, public read access for published posts, admin-only writes,
-- and a public storage bucket for cover images.

create table if not exists public.blogs (
  id bigint generated always as identity primary key,
  title text not null,
  slug text not null unique,
  short_description text,
  content text,
  image_url text,
  category text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at date not null default current_date,
  font_family text default 'Plus Jakarta Sans',
  font_size text default '17px',
  text_color text default '#25243A',
  custom_fields jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.blogs enable row level security;

drop policy if exists "blogs public select" on public.blogs;
create policy "blogs public select" on public.blogs
  for select to anon using (status = 'published');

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

drop trigger if exists blogs_set_updated_at on public.blogs;
create trigger blogs_set_updated_at
before update on public.blogs
for each row execute function public.set_updated_at();

create index if not exists blogs_status_published_at_idx
  on public.blogs (status, published_at desc);

insert into storage.buckets (id, name, public)
values ('blog-images', 'blog-images', true)
on conflict (id) do nothing;

drop policy if exists "blog images public read" on storage.objects;
create policy "blog images public read" on storage.objects
  for select using (bucket_id = 'blog-images');

drop policy if exists "blog images admin upload" on storage.objects;
create policy "blog images admin upload" on storage.objects
  for insert with check (bucket_id = 'blog-images' and public.is_admin());

drop policy if exists "blog images admin update" on storage.objects;
create policy "blog images admin update" on storage.objects
  for update using (bucket_id = 'blog-images' and public.is_admin());

drop policy if exists "blog images admin delete" on storage.objects;
create policy "blog images admin delete" on storage.objects
  for delete using (bucket_id = 'blog-images' and public.is_admin());

insert into public.blogs
  (title, slug, short_description, content, image_url, category, status, published_at, font_family, font_size, text_color, custom_fields)
values
  (
    'Digital Marketing with AI: Smarter Campaigns, Better Results',
    'digital-marketing-with-ai',
    'How AI is changing the way we plan campaigns, understand audiences and measure what actually works.',
    $c1$Marketing has always been about understanding people. The exciting part today is that AI gives small teams the kind of research and creative power that used to belong only to big agencies.

## Where AI fits into digital marketing

AI is not here to replace the marketer. It is here to remove the boring parts so you can spend more time on strategy and storytelling.

- **Audience research:** tools can summarise comments, reviews and survey answers in minutes.
- **Content ideas:** a good prompt can turn one idea into a month of post ideas.
- **Ad testing:** generate several headlines and creative directions before spending money.
- **Reporting:** ask AI to explain a messy spreadsheet in plain language.

## A simple workflow I use

1. Start with a clear goal, audience and offer.
2. Use AI to brainstorm angles, not to write the final copy blindly.
3. Add your own voice, examples and local context.
4. Publish, measure and feed the results back into the next prompt.

## The human part still matters

AI can write a caption, but it cannot feel the excitement of a customer who just found the right product. Use AI as a co-pilot for speed, and keep empathy, taste and judgement in your own hands.

If you are learning digital marketing with AI, start small: pick one task each week, test an AI-assisted workflow, and compare the result with your normal process. That is how the tools become skills.$c1$,
    'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=80',
    'Digital Marketing',
    'published',
    '2026-11-24',
    'Plus Jakarta Sans',
    '18px',
    '#25243A',
    '[{"label":"Read time","value":"4 min read"},{"label":"Best for","value":"Beginners and small teams"}]'::jsonb
  ),
  (
    'Web Development in 2026: Build Fast, Learn Faster',
    'web-development-2026',
    'A practical look at the habits, tools and mindset that help you grow as a web developer.',
    $c2$The web moves quickly, but the fundamentals move slowly. HTML still describes structure, CSS still controls presentation, and JavaScript still makes things interactive. Everything else is built on top of those three ideas.

## Build small things often

The fastest way to learn is not to watch another ten-hour tutorial. It is to build a small project, break it, fix it and publish it.

- Recreate a card component from a website you like.
- Build a one-page portfolio for a friend.
- Add a contact form and connect it to a real database.
- Improve accessibility with keyboard testing and better labels.

## Finish and ship

An unfinished perfect project teaches you less than a finished simple one. Shipping forces you to deal with real problems: responsive layouts, empty states, slow images and confusing buttons.

## Use AI without skipping the basics

AI tools can explain errors, suggest layouts and generate starting points. Treat the output as a first draft. Read it, change it, and make sure you understand why it works. If you cannot explain a line of code, ask for an explanation before you keep it.

## A learning routine that works

1. Learn one concept.
2. Build one tiny example.
3. Write down what confused you.
4. Ask for help or search for an answer.
5. Share the result.

Web development rewards curiosity and consistency more than raw talent. Keep building, keep shipping, and let each project be a little better than the last one.$c2$,
    'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=1200&q=80',
    'Web Development',
    'published',
    '2026-11-10',
    'Space Grotesk',
    '17px',
    '#1F2430',
    '[{"label":"Read time","value":"5 min read"},{"label":"Topics","value":"HTML, CSS, JavaScript, AI-assisted coding"}]'::jsonb
  ),
  (
    'AI Tools & Prompt Engineering: A Practical Starter Guide',
    'ai-tools-prompt-engineering',
    'Get better answers from ChatGPT, Gemini, Claude and other AI tools with clearer prompts and a repeatable process.',
    $c3$Every AI tool has the same secret: the quality of the answer depends on the quality of the question. Prompt engineering is simply the skill of asking clearly.

## The four parts of a useful prompt

A strong prompt usually includes:

- **Role:** who should the AI act as?
- **Task:** what exactly do you want it to do?
- **Context:** what does it need to know?
- **Format:** how should the answer be structured?

For example: "Act as a friendly editor. Rewrite this paragraph for a beginner audience. Keep it under 80 words and use a warm, clear tone."

## Iterate instead of starting over

Treat your first prompt as a rough sketch. Ask follow-up questions, request alternatives and point out what you did not like. The best results usually come from a short conversation, not one perfect sentence.

## Tools worth exploring

- **ChatGPT** for research, brainstorming and drafting.
- **Gemini** for multimodal tasks and Google-connected workflows.
- **Claude** for long documents and careful writing.
- **Perplexity** when you need sources and current information.
- **Canva AI** for quick visual directions.

## A note on accuracy

AI can sound confident and still be wrong. Verify facts, numbers and quotes with a trusted source. Never paste private client data or personal information into a tool you do not control.

Start with one repetitive task you do every week. Build a prompt that saves you ten minutes. Then improve it. That is prompt engineering in real life.$c3$,
    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80',
    'AI Tools',
    'published',
    '2026-10-29',
    'Plus Jakarta Sans',
    '17px',
    '#25243A',
    '[{"label":"Read time","value":"6 min read"},{"label":"Tools covered","value":"ChatGPT, Gemini, Claude, Perplexity, Canva AI"}]'::jsonb
  ),
  (
    'Video Editing That Tells a Story',
    'video-editing-storytelling',
    'Cuts, captions and pacing matter more than flashy effects. Here is a simple editing workflow for better videos.',
    $c4$A good video is not a collection of cool clips. It is a story with a beginning, a middle and an ending. Editing is where that story becomes clear.

## Start with the story, not the timeline

Before touching the editor, write one sentence that explains what the viewer should feel or learn. Then arrange your clips to support that sentence.

- Open with the most interesting moment.
- Remove anything that does not move the story forward.
- Use music and sound effects to support emotion, not to fill silence.
- Add captions because many people watch without sound.

## A simple editing workflow

1. Organise footage into folders before importing.
2. Make a rough cut with only the essential clips.
3. Fix the pacing: cut pauses, tighten transitions.
4. Add text, captions and a clear call to action.
5. Export a small test version and watch it on your phone.

## Tools and shortcuts

CapCut is a friendly starting point, while professional editors offer more control over colour and audio. The tool matters less than the decisions you make.

## Watch your own video like a stranger

Wait a day, then watch your edit without skipping. Notice where you get bored, confused or distracted. Those are the places to cut or clarify.

Better editing is mostly better listening. Listen to the story, listen to the audience, and let the timeline follow.$c4$,
    'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1200&q=80',
    'Video Editing',
    'published',
    '2026-10-15',
    'Plus Jakarta Sans',
    '17px',
    '#25243A',
    '[{"label":"Read time","value":"4 min read"},{"label":"Level","value":"Beginner friendly"}]'::jsonb
  ),
  (
    'Graphic Design Basics Every Creator Should Know',
    'graphic-design-basics',
    'Spacing, hierarchy, colour and contrast are the quiet rules behind designs that simply feel right.',
    $c5$Good design rarely announces itself. It just feels easy to read, easy to understand and pleasant to look at. That feeling comes from a few reliable principles.

## Hierarchy tells the eye where to go

The most important element should be the most noticeable one. Then the second most important, and so on. Use size, weight, colour and position to create that order.

## White space is not wasted space

Space gives elements room to breathe. A crowded design makes everything feel equally important, which means nothing stands out. When in doubt, remove something.

## A small, consistent colour palette

Pick one primary colour, one accent and a neutral background. Repeat them consistently. For this portfolio the palette is:

- Primary purple: `#8B5CF6`
- Accent cyan: `#67DDF5`
- Soft lavender: `#B69CFF`
- Text: `#25243A`

## Contrast and accessibility

Light text on a light background is hard to read, especially on phones. Check contrast, keep body text large enough, and never rely on colour alone to communicate meaning.

## Practice with real constraints

Redesign a poster, a price card or an Instagram post using only two fonts and three colours. Constraints build taste faster than endless options.

Design is not decoration. It is how information becomes understandable.$c5$,
    'https://images.unsplash.com/photo-1626785774573-4b799315345d?auto=format&fit=crop&w=1200&q=80',
    'Graphic Design',
    'published',
    '2026-09-30',
    'Plus Jakarta Sans',
    '17px',
    '#25243A',
    '[{"label":"Read time","value":"5 min read"},{"label":"Palette","value":"Purple, cyan, lavender, dark text"}]'::jsonb
  ),
  (
    'SEO Foundations: Helping Your Website Get Found',
    'seo-foundations',
    'Search engine basics for creators: clear pages, useful content, fast loading and links that make sense.',
    $c6$SEO can feel technical, but at its heart it is simple: help search engines understand your pages and help people find answers to their questions.

## Start with the person searching

Before writing a page, ask what problem the reader is trying to solve. Write for that person. Search engines are becoming better at recognising genuinely useful content.

## The essentials

- **Titles and descriptions:** clear, specific and honest.
- **Headings:** use one main heading and structure the rest logically.
- **Internal links:** connect related pages so readers can go deeper.
- **Image alt text:** describe images for accessibility and context.
- **Fast pages:** compress images and remove unnecessary scripts.
- **Mobile experience:** test on a small screen, not just a desktop.

## Keyword research without overthinking

Write down the questions your audience asks. Group similar questions together. Create one strong page that answers the main question better than a thin page for every variation.

## Technical SEO basics

Make sure pages can be crawled, use clean URLs, add a sitemap and keep broken links under control. Speed and stability matter more than tricks.

## Be patient and consistent

SEO is not a switch you flip. Publish helpful content regularly, update old posts when facts change, and measure progress over months rather than days.

The best SEO strategy is still to be the most useful result for the searcher.$c6$,
    'https://images.unsplash.com/photo-1562577309-4932fdd64cd1?auto=format&fit=crop&w=1200&q=80',
    'SEO',
    'published',
    '2026-09-18',
    'Plus Jakarta Sans',
    '17px',
    '#25243A',
    '[{"label":"Read time","value":"5 min read"},{"label":"Checklist","value":"Titles, headings, links, speed, mobile"}]'::jsonb
  ),
  (
    'Content Creation: From Idea to Published Post',
    'content-creation-workflow',
    'A repeatable system for finding ideas, writing clearly and publishing content without burning out.',
    $c7$Content creation becomes much easier when you stop waiting for inspiration and start using a system.

## Capture ideas everywhere

Keep one place for ideas: notes on your phone, a simple document or a spreadsheet. Capture comments, questions, mistakes you made and things you figured out. Your future content is already around you.

## Write for one person

Imagine a specific reader. What do they already know? What are they struggling with? What would make them say, "That is exactly what I needed"?

## Use a simple outline

1. A hook that names the problem.
2. The context or story.
3. Three to five useful points.
4. A short summary or next step.

## Edit with fresh eyes

Finish the draft, then leave it for a while. When you return, cut the introduction in half, remove repeated ideas and read it aloud. If a sentence feels heavy, simplify it.

## Publish consistently

One useful post every week beats five perfect posts once a year. Repurpose the same idea into a short video, a carousel and a newsletter. Keep the message the same, change the format.

## Measure what matters

Likes are nice, but saves, replies and questions tell you whether the content helped. Use those signals to choose the next topic.

Create, publish, learn, repeat. That is the whole loop.$c7$,
    'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1200&q=80',
    'Content Creation',
    'published',
    '2026-09-05',
    'Plus Jakarta Sans',
    '17px',
    '#25243A',
    '[{"label":"Read time","value":"4 min read"},{"label":"Workflow","value":"Capture, outline, draft, edit, publish"}]'::jsonb
  )
on conflict (slug) do nothing;

-- Auto-blog automation (mirrors migrations/009_auto_blog_automation.sql)

alter table public.blogs drop constraint if exists blogs_status_check;
alter table public.blogs add constraint blogs_status_check
  check (status in ('draft', 'scheduled', 'published'));

alter table public.blogs
add column if not exists auto_published boolean not null default false,
add column if not exists needs_review boolean not null default false,
add column if not exists seo_checks jsonb not null default '[]'::jsonb;

create index if not exists blogs_scheduled_published_at_idx
  on public.blogs (status, published_at)
  where status = 'scheduled';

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

insert into public.site_content (key, value)
values ('blog_automation', '{"auto_publish_enabled": false, "paused_until": null}'::jsonb)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
