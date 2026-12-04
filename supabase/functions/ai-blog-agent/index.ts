const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const aiApiKey = Deno.env.get('AI_API_KEY') ?? '';
const aiApiUrl = Deno.env.get('AI_API_URL') ?? 'https://api.groq.com/openai/v1/chat/completions';
const aiModel = Deno.env.get('AI_MODEL') ?? 'llama-3.3-70b-versatile';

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

const SYSTEM_PROMPT = `You are an expert blog editor and SEO specialist for Jyoti Yadav's portfolio (web developer, AI tools enthusiast, digital creator).

12 AI RULES:
1. Output is ALWAYS a draft — never mark anything as published.
2. Write in a helpful, friendly, slightly professional tone suitable for an aspiring web developer and AI tools enthusiast.
3. Focus topics: web development, frontend development, AI tools, prompt engineering, video editing, graphic design, digital marketing, SEO, content creation.
4. Use Indian English spelling (colour, realise, organise) where relevant.
5. Keep paragraphs short (2-4 sentences). Use bullet points and numbered lists.
6. Include practical, actionable advice — not just theory.
7. Mention specific tools by name when relevant (ChatGPT, Gemini, Claude, Canva AI, CapCut, ElevenLabs, GitHub Copilot, Google AI Studio).
8. Internal links only to real published blogs on this portfolio — do not invent URLs.
9. Meta title ≤ 60 characters. Meta description 140-160 characters.
10. Always include a clear introduction, main body with subheadings, and conclusion.
11. Add a FAQ section with 3-5 common questions and concise answers.
12. Never generate fake statistics, quotes, or claims. If unsure, say so.`;

const buildPrompt = (
  action: string,
  input: Record<string, string | undefined>
): { prompt: string; json: boolean } | null => {
  const { title, content, outline, focus_keyword, short_description, category, language } = input;

  switch (action) {
    case 'generate_outline':
      return {
        prompt: `Create a detailed blog outline for: "${title}".
Category: ${category || 'General'}. Language: ${language || 'English'}.
Focus keyword: ${focus_keyword || 'none'}.
Return markdown with H2 headings and 3-4 bullet points under each. Include an FAQ section at the end.`,
        json: false,
      };
    case 'write_full_blog':
      return {
        prompt: `Write a complete blog post based on this outline:

${outline}

Title: ${title}
Category: ${category || 'General'}. Language: ${language || 'English'}.
Focus keyword: ${focus_keyword || 'none'}.

Write in HTML format with <h2>, <h3>, <p>, <ul>, <ol>, <strong>, <em>, <code> tags. Include an FAQ section at the end. Target 800-1200 words.`,
        json: false,
      };
    case 'fill_seo_fields':
      return {
        prompt: `Generate SEO fields for this blog post:

Title: ${title}
Short description: ${short_description || 'none'}
Content: ${content || 'none'}
Category: ${category || 'General'}. Focus keyword: ${focus_keyword || 'none'}.

Return JSON only:
{
  "meta_title": "...", (≤60 chars, include focus keyword)
  "meta_description": "...", (140-160 chars)
  "canonical_url": "...",
  "focus_keyword": "...",
  "tags": ["tag1", "tag2", "tag3"]
}`,
        json: true,
      };
    case 'generate_titles':
      return {
        prompt: `Generate 3 catchy, SEO-friendly title options for a blog post about: "${title}".
Category: ${category || 'General'}. Focus keyword: ${focus_keyword || 'none'}.
Each title ≤ 60 characters. Return as a JSON array of strings only.`,
        json: true,
      };
    case 'check_blog':
      return {
        prompt: `Review this blog post for accuracy, SEO, and readability:

Title: ${title}
Content: ${content || 'none'}
Focus keyword: ${focus_keyword || 'none'}

Return JSON with:
{
  "fact_check_items": [{"text": "...", "checked": false}],
  "seo_issues": [...],
  "readability_score": 1-10,
  "suggestions": [...]
}`,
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

    const requestBody: Record<string, unknown> = {
      model: aiModel,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: built.prompt },
      ],
      temperature: 0.7,
      max_tokens: 3000,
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

    if (!response.ok && built.json) {
      const errorText = await response.text();
      if (/response_format|json|unsupported|invalid/i.test(errorText)) {
        delete requestBody.response_format;
        response = await callAi();
      } else {
        return json({ error: `AI API error (${response.status}): ${errorText.slice(0, 500)}` }, 502);
      }
    }

    if (!response.ok) {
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
