import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('VITE_SUPABASE_URL') ?? '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const aiApiKey = Deno.env.get('AI_API_KEY') ?? '';
const aiApiUrl = Deno.env.get('AI_API_URL') ?? 'https://api.openai.com/v1/chat/completions';
const aiModel = Deno.env.get('AI_MODEL') ?? 'gpt-4o-mini';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { action, title, content, outline, focus_keyword, short_description, category, language } = await req.json();

    if (!aiApiKey) {
      return new Response(JSON.stringify({ error: 'AI_API_KEY not configured on server.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const systemPrompt = `You are an expert blog editor and SEO specialist for Jyoti Yadav's portfolio (web developer, AI tools enthusiast, digital creator).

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
12. Never generate fake statistics, quotes, or claims. If unsure, say so.`

    let userPrompt = '';
    let responseFormat = 'text';

    switch (action) {
      case 'generate_outline':
        userPrompt = `Create a detailed blog outline for: "${title}".
Category: ${category || 'General'}. Language: ${language || 'English'}.
Focus keyword: ${focus_keyword || 'none'}.
Return markdown with H2 headings and 3-4 bullet points under each. Include an FAQ section at the end.`;
        break;
      case 'write_full_blog':
        userPrompt = `Write a complete blog post based on this outline:

${outline}

Title: ${title}
Category: ${category || 'General'}. Language: ${language || 'English'}.
Focus keyword: ${focus_keyword || 'none'}.

Write in HTML format with <h2>, <h3>, <p>, <ul>, <ol>, <strong>, <em>, <code> tags. Include an FAQ section at the end. Target 800-1200 words.`;
        responseFormat = 'text';
        break;
      case 'fill_seo_fields':
        userPrompt = `Generate SEO fields for this blog post:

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
}`;
        responseFormat = 'json';
        break;
      case 'generate_titles':
        userPrompt = `Generate 3 catchy, SEO-friendly title options for a blog post about: "${title}".
Category: ${category || 'General'}. Focus keyword: ${focus_keyword || 'none'}.
Each title ≤ 60 characters. Return as a JSON array of strings only.`;
        responseFormat = 'json';
        break;
      case 'check_blog':
        userPrompt = `Review this blog post for accuracy, SEO, and readability:

Title: ${title}
Content: ${content || 'none'}
Focus keyword: ${focus_keyword || 'none'}

Return JSON with:
{
  "fact_check_items": [{"text": "...", "checked": false}],
  "seo_issues": [...],
  "readability_score": 1-10,
  "suggestions": [...]
}`;
        responseFormat = 'json';
        break;
      default:
        return new Response(JSON.stringify({ error: 'Unknown action.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }

    const response = await fetch(aiApiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${aiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: aiModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        ...(responseFormat === 'json' ? { response_format: { type: 'json_object' } } : {}),
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return new Response(JSON.stringify({ error: `AI API error: ${errorText}` }), {
        status: response.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    const aiContent = data.choices?.[0]?.message?.content ?? '';

    return new Response(JSON.stringify({ content: aiContent, format: responseFormat }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
