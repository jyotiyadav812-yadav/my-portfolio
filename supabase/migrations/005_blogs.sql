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

notify pgrst, 'reload schema';
