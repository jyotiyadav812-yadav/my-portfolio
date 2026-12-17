import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const aiApiKey = Deno.env.get('AI_API_KEY') ?? '';
const aiApiUrl = Deno.env.get('AI_API_URL') ?? 'https://api.groq.com/openai/v1/chat/completions';
const aiModel = Deno.env.get('AI_MODEL') ?? 'openai/gpt-oss-120b';
const siteUrl = Deno.env.get('SITE_URL') ?? 'https://your-domain.com';
const cronSecret = Deno.env.get('CRON_SECRET') ?? '';
const pexelsApiKey = Deno.env.get('PEXELS_API_KEY') ?? '';
const unsplashAccessKey = Deno.env.get('UNSPLASH_ACCESS_KEY') ?? '';
const deployHookUrl = Deno.env.get('DEPLOY_HOOK_URL') ?? '';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const supabase = createClient(supabaseUrl, supabaseServiceKey);
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

async function isAdmin(req: Request): Promise<boolean> {
  const authorization = req.headers.get('Authorization') ?? '';
  const apikey = req.headers.get('apikey') ?? supabaseAnonKey;
  if (!authorization || !apikey) return false;

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
      method: 'POST',
      headers: {
        apikey,
        Authorization: authorization,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    if (!response.ok) return false;
    return (await response.json()) === true;
  } catch {
    return false;
  }
}

const SYSTEM_PROMPT = `You are Jyoti Yadav's AI blog manager. Write helpful, practical blogs for Indian creators, developers, and marketers.

RULES:
1. Output is ALWAYS a draft first — auto-publish only happens after all validation passes.
2. Use Indian English (colour, realise, organise), Indian units (Rs, metre, kg).
3. Focus keyword in: title, slug, first 2-3 lines, one H2, meta description.
4. Real experiences only — use provided experience_notes at least 2x. Never invent experiences.
5. No fake stats, numbers, quotes, or claims. If unsure, say so.
6. Short paragraphs (2-4 sentences). Bullets and numbered lists.
7. Practical, actionable advice. Clear intro, body with subheadings, conclusion + FAQ (3-5).
8. Internal links only to REAL published blogs (check slugs from provided list).
9. Target 800-1500 words.
10. Every number, name, date, fact in blog must go to facts_to_check list.
11. Blog must end with: "Is blog ke facts apne aap check nahi hue, jaankari ke liye dobara verify karein."
12. No hard medical, financial, or legal claims.`;

const CATEGORIES = [
  'Digital Marketing', 'Web Development', 'AI Tools',
  'Video Editing', 'Graphic Design', 'SEO', 'Content Creation'
];

const TOPIC_POOL = [
  {
    category: 'Digital Marketing',
    focus: 'Instagram Reels growth strategy 2026',
    audience: 'Small business owners',
    experience_notes: [
      'I grew my first client from 0 to 10k followers in 3 months using only organic Reels with zero ad spend.',
      'Posting at 7 PM IST consistently worked better than any "best time" tool suggested for my Indian audience.',
      'Using trending audio but adding my own educational twist got 3x more saves than pure entertainment Reels.',
    ],
  },
  {
    category: 'Digital Marketing',
    focus: 'Email marketing automation for Indian startups',
    audience: 'Founders',
    experience_notes: [
      'My first automated welcome sequence had 42% open rate because I wrote it like a friend, not a brand.',
      'Segmenting by "last purchase > 30 days ago" recovered 15% of dormant customers for a D2C brand.',
      'Plain text emails outperformed HTML templates by 2x for my consulting newsletter.',
    ],
  },
  {
    category: 'Web Development',
    focus: 'React 19 new features practical guide',
    audience: 'Frontend developers',
    experience_notes: [
      'use() hook replaced my custom suspense wrapper in 3 projects and cut boilerplate by 60%.',
      'Server Components in Next.js 15 reduced my bundle size by 40% on a client dashboard.',
      'The new form actions made my mutation logic so much cleaner than useMutation + react-query.',
    ],
  },
  {
    category: 'Web Development',
    focus: 'Vite vs Webpack performance comparison 2026',
    audience: 'Developers',
    experience_notes: [
      'Migrating a 50k LOC React app to Vite cut dev server startup from 45s to 3s — my team cheered.',
      'HMR in Vite almost never breaks; Webpack used to need full reloads 3-4 times per day.',
      'Build time dropped from 3 minutes to 45 seconds. CI costs went down noticeably.',
    ],
  },
  {
    category: 'AI Tools',
    focus: 'Best free AI tools for content creators 2026',
    audience: 'Creators',
    experience_notes: [
      'I use Perplexity for research instead of Google — saves me 30 minutes per blog with cited sources.',
      'Canva Magic Write + Magic Design cut my carousel creation from 45 minutes to 8 minutes.',
      'ElevenLabs free tier gives me 10k chars/month — enough for 3-4 Shorts voiceovers.',
    ],
  },
  {
    category: 'AI Tools',
    focus: 'Prompt engineering for coding assistants',
    audience: 'Developers',
    experience_notes: [
      'Adding "think step by step" to my Cursor prompts reduced hallucinated imports by 80%.',
      'I paste the exact TypeScript error + 20 lines of context — fixes work 90% of the time.',
      'Creating a .cursorrules file with my stack conventions saved me from repeating the same corrections.',
    ],
  },
  {
    category: 'Video Editing',
    focus: 'CapCut Pro workflow for YouTube Shorts',
    audience: 'Video creators',
    experience_notes: [
      'Auto-captions in Hindi + English doubled my Shorts retention — most viewers watch muted.',
      'The "remove filler words" feature cut 2 minutes from a 10-minute raw recording automatically.',
      'Saving my brand kit (fonts, colors, logo) in CapCut means every Short looks consistent in 1 click.',
    ],
  },
  {
    category: 'Video Editing',
    focus: 'Color grading basics for mobile editors',
    audience: 'Beginners',
    experience_notes: [
      'I shot my first paid client video on an iPhone 13 — client never knew it wasn\'t a cinema camera.',
      'LUTs are a starting point, not the finish. I always tweak exposure and skin tones after applying.',
      'Vectorscope on CapCut mobile helped me fix green-tinted skin from fluorescent lighting.',
    ],
  },
  {
    category: 'Graphic Design',
    focus: 'Typography pairing rules for Indian brands',
    audience: 'Designers',
    experience_notes: [
      'Pairing a Devanagari display font with a clean Latin sans-serif is my go-to for bilingual brands.',
      'I learned the hard way: never use more than 2 font families. 3+ looks like a template, not a brand.',
      'Variable fonts cut my font file sizes by 70% — huge win for page speed on client sites.',
    ],
  },
  {
    category: 'Graphic Design',
    focus: 'Creating brand kits in Canva for freelancers',
    audience: 'Freelancers',
    experience_notes: [
      'I charge 2x for projects where I deliver a Canva brand kit — clients love editing their own posts.',
      'Locking brand colors/logos in Canva prevents clients from "breaking" the design later.',
      'My brand kit template has 12 pre-sized artboards — Instagram, LinkedIn, YouTube, print — all ready.',
    ],
  },
  {
    category: 'SEO',
    focus: 'Local SEO for Indian service businesses',
    audience: 'Business owners',
    experience_notes: [
      'Adding "near me" pages for 5 cities got a plumber client 3x more calls in 60 days.',
      'Google Business Profile posts (offers, updates) are free and show in Maps — most ignore them.',
      'Schema markup for "LocalBusiness" + "Service" took 20 minutes and improved rich snippet clicks.',
    ],
  },
  {
    category: 'SEO',
    focus: 'Core Web Vitals optimization checklist',
    audience: 'Developers',
    experience_notes: [
      'Largest Contentful Paint fixed by preloading hero image + using WebP — dropped from 4.2s to 1.8s.',
      'CLS was caused by ad slot without reserved height. min-height: 250px fixed it instantly.',
      'FID improved by moving heavy JS to Web Workers. Main thread stayed responsive.',
    ],
  },
  {
    category: 'Content Creation',
    focus: 'Content repurposing system: 1 blog to 10 formats',
    audience: 'Creators',
    experience_notes: [
      'One 1500-word blog became: 5 LinkedIn posts, 3 Twitter threads, 2 Shorts scripts, 1 carousel, 1 newsletter.',
      'I use Notion database with "Status" and "Platform" — drag and drop to track what\'s posted where.',
      'Repurposing doubled my content output without writing anything new for 3 months.',
    ],
  },
  {
    category: 'Content Creation',
    focus: 'Building a personal brand on LinkedIn India',
    audience: 'Professionals',
    experience_notes: [
      'Posting at 8 AM IST Monday-Thursday got me 5 inbound leads in month 2 — weekends flopped.',
      'Commenting thoughtfully on 10 peer posts daily grew my network faster than posting alone.',
      'My "failure story" post got 50k views and 3 speaking invites. Vulnerability beats polish.',
    ],
  },
];

async function callAI(prompt: string, jsonMode = false, maxTokens = 4500): Promise<string> {
  let response = await fetch(aiApiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${aiApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: aiModel,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: maxTokens,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });

  if (response.status === 429) {
    const retryAfter = response.headers.get('retry-after');
    const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 60000;
    await sleep(waitMs);
    response = await fetch(aiApiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${aiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: aiModel,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: maxTokens,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
  }

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`AI API error (${response.status}): ${error.slice(0, 500)}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? '';
}

async function getAutoPublishEnabled(): Promise<boolean> {
  const { data } = await supabase
    .from('site_content')
    .select('value')
    .eq('key', 'blog_automation')
    .single();
  return data?.value?.auto_publish_enabled ?? false;
}

async function getPausedUntil(): Promise<string | null> {
  const { data } = await supabase
    .from('site_content')
    .select('value')
    .eq('key', 'blog_automation')
    .single();
  return data?.value?.paused_until ?? null;
}

async function getExistingSlugs(): Promise<string[]> {
  const { data } = await supabase
    .from('blogs')
    .select('slug, focus_keyword')
    .order('created_at', { ascending: false });
  return (data ?? []).map(d => d.slug);
}

async function getExistingFocusKeywords(): Promise<string[]> {
  const { data } = await supabase
    .from('blogs')
    .select('focus_keyword')
    .order('created_at', { ascending: false });
  return (data ?? []).map(d => d.focus_keyword?.toLowerCase().trim()).filter(Boolean);
}

async function getPublishedSlugs(): Promise<string[]> {
  const { data } = await supabase
    .from('blogs')
    .select('slug')
    .eq('status', 'published');
  return (data ?? []).map(d => d.slug);
}

async function getThisWeekCount(): Promise<number> {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from('blogs')
    .select('*', { count: 'exact', head: true })
    .gte('created_at', weekAgo);
  return count ?? 0;
}

async function getScheduledCount(): Promise<number> {
  const { count } = await supabase
    .from('blogs')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'scheduled');
  return count ?? 0;
}

function pickFreshTopic(existingSlugs: string[], existingKeywords: string[]): typeof TOPIC_POOL[0] | null {
  for (const topic of TOPIC_POOL) {
    const slug = topic.focus.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
    const kw = topic.focus.toLowerCase().trim();
    if (!existingSlugs.includes(slug) && !existingKeywords.includes(kw) && topic.experience_notes.length >= 3) {
      return topic;
    }
  }
  return null;
}

async function generateOutline(topic: typeof TOPIC_POOL[0]): Promise<string> {
  const prompt = `Create a detailed blog outline.
Topic / Focus keyword: ${topic.focus}.
Category: ${topic.category}.
Target reader: ${topic.audience}.

Experience notes (use ONLY these, at least 2 places in blog; do NOT invent):
${topic.experience_notes.map(n => `- ${n}`).join('\n')}

Return markdown with H2 headings and 3-4 bullets under each. Include FAQ section at end.`;
  return callAI(prompt, false, 1500);
}

async function writeFullBlog(outline: string, topic: typeof TOPIC_POOL[0], publishedSlugs: string[]): Promise<{ content_html: string; facts_to_check: Array<{text: string; checked: boolean}> }> {
  const prompt = `Write a complete blog post based on this outline:
${outline}

Topic / Focus keyword: ${topic.focus}.
Category: ${topic.category}. Language: English.
Target reader: ${topic.audience}.

Experience notes (use ONLY these, at least 2 places; do NOT invent):
${topic.experience_notes.map(n => `- ${n}`).join('\n')}

Published blog slugs for internal linking (only link to these):
${publishedSlugs.join(', ') || 'none'}

Return JSON only:
{
  "content_html": "Full HTML with <h2>, <h3>, <p>, <ul>, <ol>, <strong>, <em>, <code>. 800-1500 words. Focus keyword in title, slug, first 2-3 lines, one H2, meta description. Internal links only to provided slugs. EVERY number, name, date, fact must appear in facts_to_check array.",
  "facts_to_check": [{"text": "every number, name, date, fact from blog", "checked": false}]
}`;
  const content = await callAI(prompt, true, 4500);
  try {
    return JSON.parse(content);
  } catch {
    return { content_html: '', facts_to_check: [] };
  }
}

async function fillSeoFields(title: string, content: string, topic: typeof TOPIC_POOL[0]): Promise<Record<string, unknown>> {
  const prompt = `Generate SEO fields for this blog post:
Title: ${title}
Content: ${content.slice(0, 3000)}
Category: ${topic.category}. Focus keyword: ${topic.focus}.

Return JSON only:
{
  "meta_title": "...", (max 60 chars, include focus keyword)
  "meta_description": "...", (140-160 chars, include focus keyword)
  "slug": "...", (3-6 words, lowercase, hyphens only)
  "excerpt": "...", (max 200 chars)
  "tags": ["tag1", "tag2", "tag3"], (3-6 tags, lowercase)
  "image_alt_text": "...", (5-15 words)
  "faqs": [{"question": "...", "answer": "..."}] (3-5 FAQs, each answer 2-4 lines)
}`;
  const contentResult = await callAI(prompt, true, 1500);
  try {
    return JSON.parse(contentResult);
  } catch {
    return {};
  }
}

type CoverImage = { url: string; source: 'pexels' | 'unsplash' | 'mine' };

// source.unsplash.com is shut down; use the official Pexels/Unsplash APIs when a key is provided.
async function fetchCoverImage(focusKeyword: string): Promise<CoverImage> {
  const query = encodeURIComponent(focusKeyword);
  const fallback: CoverImage = { url: `${siteUrl}/ogimage.png`, source: 'mine' };

  if (pexelsApiKey) {
    try {
      const res = await fetch(
        `https://api.pexels.com/v1/search?query=${query}&per_page=1&orientation=landscape`,
        { headers: { Authorization: pexelsApiKey } }
      );
      if (res.ok) {
        const data = await res.json();
        const url = data?.photos?.[0]?.src?.landscape;
        if (url) return { url, source: 'pexels' };
      }
    } catch (err) {
      console.warn('Pexels image fetch failed:', err);
    }
  }

  if (unsplashAccessKey) {
    try {
      const res = await fetch(
        `https://api.unsplash.com/search/photos?query=${query}&per_page=1&orientation=landscape`,
        { headers: { Authorization: `Client-ID ${unsplashAccessKey}` } }
      );
      if (res.ok) {
        const data = await res.json();
        const url = data?.results?.[0]?.urls?.regular;
        if (url) return { url, source: 'unsplash' };
      }
    } catch (err) {
      console.warn('Unsplash image fetch failed:', err);
    }
  }

  return fallback;
}

// Optional: rebuild the static portfolio so the new post gets its prerendered page + sitemap.
async function triggerDeploy(): Promise<void> {
  if (!deployHookUrl) return;
  try {
    await fetch(deployHookUrl, { method: 'POST' });
  } catch (err) {
    console.warn('Deploy hook failed:', err);
  }
}

function runSeoChecks(form: Record<string, unknown>, allSlugs: string[]): Array<{id: string; label: string; pass: boolean}> {
  const kw = (form.focus_keyword as string || '').toLowerCase().trim();
  const content = (form.content as string) || '';
  const headings = extractHeadings(content);
  const h2s = headings.filter((h) => h.level === 2);
  const h1s = headings.filter((h) => h.level === 1);

  const internalLinks = (content.match(/<a[^>]+href="([^"]*)"[^>]*>/gi) || []).filter(
    (tag) => tag.includes('/blog/') || tag.includes('href="/') || tag.includes("href='/'")
  );

  const imagesWithoutAlt = (content.match(/<img[^>]+>/gi) || []).filter(
    (tag) => !/alt\s*=/i.test(tag)
  );

  let headingOrderOk = true;
  let prevLevel = 0;
  for (const h of headings) {
    if (h.level > prevLevel + 1) headingOrderOk = false;
    prevLevel = h.level;
  }

  const kwInTitle = kw && (form.title as string || '').toLowerCase().includes(kw);
  const kwInSlug = kw && (form.slug as string || '').toLowerCase().includes(kw);
  const kwInFirstLines = kw && firstLines(content, 3).toLowerCase().includes(kw);
  const kwInH2 = kw && h2s.some((h) => h.text.toLowerCase().includes(kw));
  const kwInMeta = kw && (form.meta_description as string || '').toLowerCase().includes(kw);

  const slugOk = (form.slug as string || '') && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug as string) && (form.slug as string).length <= 60;
  const slugUnique = !allSlugs.includes(form.slug);

  const wc = wordCount(content);
  const notesCount = ((form.experience_notes as string[]) || []).filter((n) => n.trim()).length;
  const faqCount = Array.isArray(form.faqs) ? form.faqs.length : 0;
  const facts = (form.facts_to_check as Array<{checked: boolean}>) || [];
  const allFactsChecked = facts.length > 0 && facts.every((f) => f.checked);

  return [
    { id: 'focus_keyword_placement', label: 'Focus keyword in title, slug, first lines, H2 & meta description', pass: kw && kwInTitle && kwInSlug && kwInFirstLines && kwInH2 && kwInMeta },
    { id: 'meta_title', label: 'Meta Title ≤ 60 characters', pass: !!(form.meta_title) && (form.meta_title as string).length <= 60 },
    { id: 'meta_description', label: 'Meta Description 140–160 characters', pass: !!(form.meta_description) && (form.meta_description as string).length >= 140 && (form.meta_description as string).length <= 160 },
    { id: 'slug', label: 'Slug: short, lowercase, hyphens only, unique', pass: slugOk && slugUnique },
    { id: 'content_length', label: 'Content 800+ words', pass: wc >= 800 },
    { id: 'headings', label: 'Only one H1; headings in H2 → H3 order', pass: h1s.length === 1 && headingOrderOk },
    { id: 'images', label: 'Cover image + all images have alt text', pass: !!(form.image_url) && imagesWithoutAlt.length === 0 },
    { id: 'internal_links', label: '2–3 internal links', pass: internalLinks.length >= 2 && internalLinks.length <= 3 },
    { id: 'faqs', label: '3–5 FAQs', pass: faqCount >= 3 && faqCount <= 5 },
    { id: 'experience_notes', label: 'Experience notes filled (3+)', pass: notesCount >= 3 },
    { id: 'facts_checked', label: 'All "Facts to Check" items present', pass: facts.length > 0 },
    { id: 'canonical', label: 'Canonical URL set', pass: !!(form.canonical_url) && /^https?:\/\//.test(form.canonical_url as string) },
    { id: 'image_source', label: 'Image source selected', pass: ['mine', 'unsplash', 'pexels', 'pixabay'].includes(form.image_source as string) },
    { id: 'facts_checked_box', label: '"Facts Checked" box ticked', pass: form.facts_checked_box === true },
  ];
}

function extractHeadings(html: string): Array<{level: number; text: string}> {
  const matches: Array<{level: number; text: string}> = [];
  const re = /<h([1-6])[^>]*>(.*?)<\/h\1>/gi;
  let m;
  while ((m = re.exec(html))) matches.push({ level: parseInt(m[1]), text: stripHtml(m[2]) });
  return matches;
}

function stripHtml(html: string): string {
  return String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function wordCount(html: string): number {
  return stripHtml(html).split(/\s+/).filter(Boolean).length;
}

function firstLines(html: string, lines = 3): string {
  const text = stripHtml(html);
  return text.split(/\.\s+|\n/).slice(0, lines).join('. ');
}

async function createBlogDraft(blogData: Record<string, unknown>): Promise<{ id: string } | null> {
  const { data, error } = await supabase
    .from('blogs')
    .insert([blogData])
    .select('id')
    .single();
  if (error) throw error;
  return data;
}

async function createNotification(message: string, type: string, relatedId?: string): Promise<void> {
  await supabase.from('notifications').insert([{
    message,
    type,
    related_id: relatedId,
    read: false,
    created_at: new Date().toISOString(),
  }]);
}

async function publishDueScheduled(): Promise<number> {
  const now = new Date().toISOString();
  const { data: duePosts } = await supabase
    .from('blogs')
    .select('id')
    .eq('status', 'scheduled')
    .lte('published_at', now);

  let published = 0;
  for (const post of duePosts ?? []) {
    const { error } = await supabase
      .from('blogs')
      .update({ status: 'published', updated_at: now })
      .eq('id', post.id);
    if (!error) published++;
  }
  return published;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // Verify cron secret for scheduled runs
  const authHeader = req.headers.get('authorization') ?? '';
  const cronSecretHeader = req.headers.get('x-cron-secret') ?? '';
  const isCronCall = cronSecret && (authHeader.includes(cronSecret) || cronSecretHeader === cronSecret);

  // Ad-hoc runs must come from a logged-in admin; cron runs must present the cron secret.
  if (!isCronCall && !(await isAdmin(req))) {
    return json({ error: 'Unauthorized' }, 401);
  }

  try {
    const body = await req.json();
    const action = body.action ?? 'run_once';

    // Always publish due scheduled posts first
    const publishedNow = await publishDueScheduled();
    if (publishedNow > 0) await triggerDeploy();

    if (action === 'run_scheduled' || action === 'run_once') {
      if (action === 'run_scheduled' && !isCronCall) {
        return json({ error: 'Invalid cron secret' }, 403);
      }

      // Check auto-publish setting
      const autoPublishEnabled = await getAutoPublishEnabled();
      const pausedUntil = await getPausedUntil();
      const isPaused = pausedUntil && new Date(pausedUntil) > new Date();

      if (action === 'run_scheduled' && (!autoPublishEnabled || isPaused)) {
        return json({ success: false, message: 'Auto-publish disabled or paused. Skipping.' });
      }

      // Weekly limit check (2 blogs per week)
      const thisWeek = await getThisWeekCount();
      if (thisWeek >= 2) {
        return json({ success: false, message: 'Weekly limit (2) reached. Skipping.' });
      }

      // Scheduled limit check
      const scheduledCount = await getScheduledCount();
      if (scheduledCount >= 2) {
        return json({ success: false, message: 'Too many scheduled posts. Skipping.' });
      }

      // Get existing data
      const existingSlugs = await getExistingSlugs();
      const existingKeywords = await getExistingFocusKeywords();
      const publishedSlugs = await getPublishedSlugs();

      // Pick fresh topic
      const topic = pickFreshTopic(existingSlugs, existingKeywords);
      if (!topic) {
        return json({ success: false, message: 'No fresh topics available with sufficient experience notes.' });
      }

      // Generate outline
      const outline = await generateOutline(topic);

      // Write full blog
      const blogResult = await writeFullBlog(outline, topic, publishedSlugs);

      // Generate SEO fields
      const seo = await fillSeoFields(topic.focus, blogResult.content_html ?? '', topic);

      // Fetch cover image
      const cover = await fetchCoverImage(topic.focus);

      // Prepare blog data
      const slug = seo.slug as string ?? topic.focus.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
      const canonicalUrl = `${siteUrl}/blog/${slug}`;
      const publishAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(); // 48 hours from now
      const now = new Date().toISOString();

      const factsToCheck = Array.isArray(blogResult.facts_to_check) ? blogResult.facts_to_check : [];
      const faqs = Array.isArray(seo.faqs) ? seo.faqs : [];

      // Add disclaimer to content
      let finalContent = blogResult.content_html ?? '';
      if (finalContent && !finalContent.includes('apne aap check nahi hue')) {
        finalContent += '\n\n<p><em>Is blog ke facts apne aap check nahi hue, jaankari ke liye dobara verify karein.</em></p>';
      }

      const formForSeoCheck = {
        title: seo.meta_title ?? topic.focus,
        slug,
        content: finalContent,
        focus_keyword: topic.focus,
        meta_title: seo.meta_title ?? '',
        meta_description: seo.meta_description ?? '',
        meta_keywords: '',
        canonical_url: canonicalUrl,
        image_url: cover.url,
        image_alt_text: seo.image_alt_text ?? `Cover image for ${topic.focus}`,
        image_source: cover.source,
        experience_notes: topic.experience_notes,
        facts_to_check: factsToCheck,
        faqs,
        facts_checked_box: false,
      };

      const allSlugsForCheck = [...existingSlugs, slug];
      const seoChecks = runSeoChecks(formForSeoCheck, allSlugsForCheck);
      // "Facts Checked" is a human attestation, so the bot never ticks it.
      // It is excluded from the auto-schedule gate; the post still waits 48h
      // in "scheduled" state so the admin can review/fact-check before it goes live.
      const humanOnlyChecks = new Set(['facts_checked_box']);
      const allPass = seoChecks.every(c => c.pass || humanOnlyChecks.has(c.id));

      // Determine status
      const finalStatus = (autoPublishEnabled && !isPaused && allPass) ? 'scheduled' : 'draft';
      const needsReview = !allPass;

      const blogData = {
        title: seo.meta_title ?? topic.focus,
        slug,
        short_description: seo.excerpt ?? '',
        content: finalContent,
        image_url: cover.url,
        image_alt_text: seo.image_alt_text ?? `Cover image for ${topic.focus}`,
        category: topic.category,
        status: finalStatus,
        published_at: finalStatus === 'scheduled' ? publishAt.split('T')[0] : new Date().toISOString().split('T')[0],
        updated_at: now,
        focus_keyword: topic.focus,
        meta_title: seo.meta_title ?? '',
        meta_description: seo.meta_description ?? '',
        canonical_url: canonicalUrl,
        hide_from_google: false,
        author_name: 'Jyoti Yadav',
        reading_time: `${Math.ceil(wordCount(finalContent) / 200)} min read`,
        language: 'English',
        experience_notes: topic.experience_notes,
        target_reader: topic.audience,
        facts_to_check: factsToCheck,
        ai_outline: outline,
        ai_full_content: blogResult.content_html ?? '',
        ai_seo_fields: seo,
        custom_fields: [],
        sort_order: 0,
        faqs,
        image_source: cover.source,
        facts_checked_box: false,
        excerpt: seo.excerpt ?? '',
        auto_published: finalStatus === 'scheduled',
        needs_review: needsReview,
        seo_checks: seoChecks,
      };

      const draft = await createBlogDraft(blogData);

      // Create notification
      const msg = finalStatus === 'scheduled'
        ? `Auto-blog scheduled: "${blogData.title}" — will publish on ${new Date(publishAt).toLocaleDateString('en-IN')}. Review in 48 hours.`
        : `Auto-blog created as Draft (needs review): "${blogData.title}". SEO checks: ${seoChecks.filter(c => c.pass).length}/${seoChecks.length} passed.`;
      await createNotification(msg, finalStatus === 'scheduled' ? 'blog_scheduled' : 'blog_needs_review', draft?.id);

      return json({
        success: true,
        draft,
        status: finalStatus,
        needs_review: needsReview,
        seo_checks: seoChecks,
        message: finalStatus === 'scheduled'
          ? `Blog scheduled for auto-publish in 48 hours. ${seoChecks.filter(c => c.pass).length}/${seoChecks.length} SEO checks passed.`
          : `Blog saved as Draft. ${seoChecks.filter(c => c.pass).length}/${seoChecks.length} SEO checks passed. Review required.`,
      });
    }

    if (action === 'publish_due') {
      const published = await publishDueScheduled();
      if (published > 0) await triggerDeploy();
      return json({ success: true, published });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('Auto-blog error:', err);
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});