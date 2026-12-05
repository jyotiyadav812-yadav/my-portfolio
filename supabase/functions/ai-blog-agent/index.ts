const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const aiApiKey = Deno.env.get('AI_API_KEY') ?? '';
const aiApiUrl = Deno.env.get('AI_API_URL') ?? 'https://api.groq.com/openai/v1/chat/completions';
const aiModel = Deno.env.get('AI_MODEL') ?? 'openai/gpt-oss-120b';

const MAX_TOKENS_BY_ACTION: Record<string, number> = {
  generate_outline: 1500,
  write_full_blog: 4500,
  fill_seo_fields: 1500,
  generate_titles: 500,
  check_blog: 2000,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const stripFence = (value: string) =>
  String(value)
    .replace(/^\s*```(?:json|html|markdown)?\s*/i, '')
    .replace(/\s*```\s*$/, '')
    .trim();

const safe = (value: unknown) => (value == null ? '' : String(value));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function isAdmin(req: Request) {
  const authorization = req.headers.get('Authorization') ?? '';
  const apikey = req.headers.get('apikey') ?? supabaseAnonKey;
  if (!authorization || !apikey) return false;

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
}

const SYSTEM_PROMPT = `You are an expert blog editor and SEO specialist for Jyoti Yadav's portfolio.

12 AI RULES:
1. Output is ALWAYS a draft — never mark anything as published.
2. Write for the reader, not the writer. Helpful, friendly, slightly professional tone.
3. No clickbait titles or headings.
4. Focus keyword must appear in: title, slug, first 2-3 lines, at least one H2 heading, and meta description.
5. Never generate fake statistics, numbers, quotes, or claims. If unsure, say so.
6. Only use real experiences from provided experience_notes — do not invent experiences. Experience notes must appear in the blog at least 2 times.
7. Use Indian units: metre, kg, Rs (Indian Rupees).
8. Use Indian English spelling (colour, realise, organise) where relevant.
9. Keep paragraphs short (2-4 sentences). Use bullet points and numbered lists.
10. Include practical, actionable advice — not just theory.
11. Internal links only to real published blogs — do not invent URLs.
12. Always include a clear introduction, main body with subheadings, and conclusion. Add a FAQ section with 3-5 common questions.`;

const notesText = (input: Record<string, unknown>) => {
  const notes = Array.isArray(input.experience_notes) ? input.experience_notes : [];
  if (notes.length === 0) return 'None provided.';
  return notes.map((n) => `- ${safe(n)}`).join('\n');
};

const buildPrompt = (
  action: string,
  input: Record<string, unknown>
): { prompt: string; json: boolean } | null => {
  const {
    title,
    content,
    outline,
    focus_keyword,
    short_description,
    category,
    language,
    experience_notes,
    target_reader,
  } = input;

  const nt = notesText(input);
  const kw = safe(focus_keyword);
  const t = safe(title);
  const cat = safe(category) || 'General';
  const lang = safe(language) || 'English';
  const reader = safe(target_reader) || 'General reader';

  switch (action) {
    case 'generate_outline':
      return {
        prompt: `Create a detailed blog outline.
Topic / Focus keyword: ${kw || 'General'}.
${t ? `Title: ${t}.` : 'No title provided yet.'}
Category: ${cat}. Language: ${lang}.
Target reader: ${reader}.

Experience notes (use only these real experiences, at least 2 places in the blog; do not invent any):
${nt}

Return markdown with H2 headings and 3-4 bullet points under each. Include an FAQ section at the end. Never write "undefined".`,
        json: false,
      };
    case 'write_full_blog':
      return {
        prompt: `Write a complete blog post based on this outline:

${safe(outline)}

Topic / Focus keyword: ${kw || 'General'}.
${t ? `Title: ${t}.` : ''}
Category: ${cat}. Language: ${lang}.
Target reader: ${reader}.

Experience notes (use only these real experiences, at least 2 places in the blog; do not invent any):
${nt}

Return JSON only:
{
  "content_html": "Full HTML article with <h2>, <h3>, <p>, <ul>, <ol>, <strong>, <em>, <code> tags. Target 800-1500 words. Include FAQ section at end. Focus keyword in title, slug, first 2-3 lines, one H2, and meta description.",
  "facts_to_check": [
    {"text": "every number, name, date or fact mentioned in the blog", "checked": false}
  ]
}

Include every number, name, date and fact from the blog in facts_to_check. Never write "undefined".`,
        json: true,
      };
    case 'fill_seo_fields':
      return {
        prompt: `Generate SEO fields for this blog post:

${t ? `Title: ${t}` : 'No title'}
Short description: ${safe(short_description) || 'none'}
Content: ${safe(content || outline) || 'none'}
Category: ${cat}. Focus keyword: ${kw || 'none'}.

Return JSON only:
{
  "meta_title": "...", (max 60 characters, include focus keyword)
  "meta_description": "...", (140-160 characters, include focus keyword)
  "slug": "...", (3-6 words, small letters, hyphens only)
  "excerpt": "...", (max 200 characters)
  "tags": ["tag1", "tag2", "tag3"], (3-6 tags, small letters)
  "image_alt_text": "...", (5-15 words)
  "faqs": [
    {"question": "...", "answer": "..."} (3-5 FAQs, each answer 2-4 lines)
  ]
}

Do NOT generate canonical_url. Never write "undefined".`,
        json: true,
      };
    case 'generate_titles':
      return {
        prompt: `Generate 3 catchy, SEO-friendly title options for a blog post about: "${kw || t || 'Untitled'}".
Category: ${cat}. Focus keyword: ${kw || 'none'}.
Target reader: ${reader}.
Experience notes: ${nt}
Each title ≤ 60 characters. Return as a JSON array of strings only. Never write "undefined".`,
        json: true,
      };
    case 'check_blog':
      return {
        prompt: `Review this blog post for accuracy, SEO, and readability:

${t ? `Title: ${t}` : ''}
Content: ${safe(content || 'none')}
Focus keyword: ${kw || 'none'}
Target reader: ${reader}.
Experience notes: ${nt}

Return JSON with:
{
  "fact_check_items": [{"text": "...", "checked": false}],
  "seo_issues": [...],
  "readability_score": 1-10,
  "suggestions": [...]
}
Never write "undefined".`,
        json: true,
      };
    default:
      return null;
  }
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  try {
    if (!aiApiKey) {
      return json({ error: 'AI_API_KEY is not configured on the server.' }, 500);
    }

    if (!supabaseUrl || !supabaseAnonKey) {
      return json({ error: 'Supabase auth is not configured on the server.' }, 500);
    }

    if (!(await isAdmin(req))) {
      return json({ error: 'Admin access required.' }, 403);
    }

    const input = await req.json();
    const action = String(input.action ?? '');
    const built = buildPrompt(action, input);

    if (!built) {
      return json({ error: 'Unknown action.' }, 400);
    }

    if ((input.content ?? '').length > 40000 || (input.outline ?? '').length > 20000) {
      return json({ error: 'Input is too long.' }, 413);
    }

    const maxTokens = MAX_TOKENS_BY_ACTION[action] ?? 1500;

    const requestBody: Record<string, unknown> = {
      model: aiModel,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: built.prompt },
      ],
      temperature: 0.7,
      max_tokens: maxTokens,
      ...(built.json ? { response_format: { type: 'json_object' } } : {}),
    };

    const callAi = () =>
      fetch(aiApiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${aiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

    let response = await callAi();

    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after');
      const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 60000;
      await sleep(waitMs);
      response = await callAi();
    }

    if (!response.ok && built.json) {
      const errorText = await response.text();
      if (/response_format|json|unsupported|invalid/i.test(errorText)) {
        delete requestBody.response_format;
        response = await callAi();

        if (response.status === 429) {
          const retryAfter2 = response.headers.get('retry-after');
          const waitMs2 = retryAfter2 ? parseInt(retryAfter2, 10) * 1000 : 60000;
          await sleep(waitMs2);
          response = await callAi();
        }
      } else {
        return json({ error: `AI API error (${response.status}): ${errorText.slice(0, 500)}` }, 502);
      }
    }

    if (!response.ok) {
      if (response.status === 429) {
        return json(
          { error: 'AI abhi busy hai, 1 minute baad try karein.' },
          502
        );
      }
      const errorText = await response.text();
      return json({ error: `AI API error (${response.status}): ${errorText.slice(0, 500)}` }, 502);
    }

    const data = await response.json();
    const content = stripFence(data.choices?.[0]?.message?.content ?? '');

    return json({ content, format: built.json ? 'json' : 'text' });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'AI request failed.' }, 500);
  }
});
