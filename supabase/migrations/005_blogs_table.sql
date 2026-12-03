-- Blogs table for public-facing blog section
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

-- Seed 6-7 sample blog posts
insert into public.blogs (title, description, content, image_url, category, slug, sort_order, is_published)
select v.title, v.description, v.content, v.image_url, v.category, v.slug, v.sort_order, true
from (values
  ('How I Built My Portfolio with AI Tools',
   'Sharing my journey of building this portfolio website using AI-assisted development.',
   '<p>Building a portfolio from scratch felt overwhelming at first. But with AI tools like ChatGPT, GitHub Copilot, and Cursor, the process became much smoother. In this post, I’ll walk you through my tech stack, the AI workflow I used, and what I learned along the way.</p><p>Key takeaway: AI doesn’t replace developers — it amplifies them.</p>',
   '', 'Development', 'how-i-built-my-portfolio-with-ai-tools', 1),
  ('Top 5 AI Tools for Developers in 2024',
   'My favorite AI tools that help me code faster, design better, and stay productive.',
   '<p>AI tools have become essential in my daily workflow. From code generation to debugging, here are the top 5 tools I rely on:</p><ol><li>ChatGPT — for brainstorming and writing boilerplate code</li><li>GitHub Copilot — AI pair programmer inside the editor</li><li>Claude — for thoughtful analysis and refactoring</li><li>Google AI Studio — for prototyping with Gemini</li><li>Perplexity AI — for research-backed answers</li></ol>',
   '', 'AI Tools', 'top-5-ai-tools-for-developers-2024', 2),
  ('My Digital Marketing with AI Course Experience',
   'What I’m learning in my current Digital Marketing with AI course and how it’s changing my approach.',
   '<p>I’m currently pursuing a Digital Marketing with AI course, and it’s been eye-opening. Combining traditional marketing concepts with AI-powered tools opens up so many possibilities — from automated content generation to predictive analytics.</p><p>Here’s what I’ve learned so far and how I’m applying it to my own projects.</p>',
   '', 'Learning', 'my-digital-marketing-with-ai-course-experience', 3),
  ('Video Editing Tips for Content Creators',
   'Simple editing techniques that make your videos stand out without expensive gear.',
   '<p>You don’t need a Hollywood budget to create great videos. With tools like CapCut and a few editing tricks, you can produce content that looks professional and engages your audience.</p><p>In this post, I share my go-to editing workflow, favorite transitions, and how to add AI voiceovers using ElevenLabs.</p>',
   '', 'Video Editing', 'video-editing-tips-for-content-creators', 4),
  ('Why I Chose Frontend Development',
   'The story behind my decision to focus on frontend development and building user interfaces.',
   '<p>Frontend development is where creativity meets code. I love seeing ideas come to life on the screen, and there’s something satisfying about building interfaces that people actually interact with.</p><p>Here’s why I chose this path and what keeps me motivated every day.</p>',
   '', 'Career', 'why-i-chose-frontend-development', 5),
  ('SEO Basics Every Developer Should Know',
   'Search engine optimization isn’t just for marketers — developers need it too.',
   '<p>Good SEO starts with clean code. Semantic HTML, proper meta tags, fast loading times, and mobile responsiveness all play a role in how your site ranks. In this post, I cover the SEO fundamentals every frontend developer should implement.</p>',
   '', 'SEO', 'seo-basics-every-developer-should-know', 6),
  ('Content Creation with AI: My Workflow',
   'How I use AI to ideate, write, design, and publish content faster.',
   '<p>Content creation used to take hours. With AI, I can go from idea to published post in a fraction of the time. Here’s my end-to-end workflow using tools like ChatGPT, Canva AI, and Suno AI.</p>',
   '', 'Content Creation', 'content-creation-with-ai-my-workflow', 7)
) as v(title, description, content, image_url, category, slug, sort_order, is_published)
where not exists (select 1 from public.blogs);

notify pgrst, 'reload schema';
