#!/usr/bin/env node
'use strict';

/**
 * Auto-blog agent
 * ---------------
 * 1. Finds a fresh topic with Google Custom Search (falls back to an internal pool).
 * 2. Writes a Hinglish blog with Groq and parses strict JSON
 *    { title, tag, description, slug, content }.
 * 3. Fetches a cover image from Pixabay (seeded placeholder fallback).
 * 4. Appends the post to portfolio/blogs.json and optionally commits/pushes.
 *
 * Usage:
 *   node agent/auto-blog-agent.js                 # 1 post, write + commit + push
 *   node agent/auto-blog-agent.js --count 3        # 3 posts
 *   node agent/auto-blog-agent.js --dry-run        # print only, write/commit nothing
 *   node agent/auto-blog-agent.js --no-commit      # write blogs.json but do not commit
 *   node agent/auto-blog-agent.js --no-push        # commit but do not push
 *
 * Keys (from .env or environment / CI secrets):
 *   GROQ_API_KEY, PIXABAY_API_KEY, GOOGLE_API_KEY, GOOGLE_CX
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BLOGS_PATH = path.join(ROOT, 'portfolio', 'blogs.json');
const ENV_PATH = path.join(ROOT, '.env');

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const key = match[1];
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    // Real environment variables (e.g. GitHub Actions secrets) always win.
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnvFile(ENV_PATH);

const CONFIG = {
  groqKey: process.env.GROQ_API_KEY || '',
  pixabayKey: process.env.PIXABAY_API_KEY || '',
  googleKey: process.env.GOOGLE_API_KEY || '',
  googleCx: process.env.GOOGLE_CX || '',
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  fallbackModel: 'llama-3.3-70b-versatile',
};

const NICHE_TOPICS = [
  'AI tools for students in India',
  'tech skills for Indian students career',
  'how to use AI tools for studying',
  'best free tech tools for students in India',
  'career tips for students in India 2026',
  'AI for everyday productivity for students',
  'emerging tech careers in India',
  'digital skills for job seekers in India',
  'freelancing for Indian students 2026',
  'make money online as a student India',
  'college life hacks for Indian students',
  'latest AI updates December 2026',
  'new tech trends India 2026',
  'student side hustle ideas India',
  'Google Career Certificate worth it India',
];
const TAGS = ['AI Tools', 'Tech', 'Student Career Tips', 'Freelancing', 'Money', 'College Life', 'Trends'];

const DAY_INDEX = Math.floor(Date.now() / 86400000);

function pick(list, index) {
  return list[((index % list.length) + list.length) % list.length];
}

function normalizeKey(value) {
  return String(value || '').toLowerCase().trim();
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function todayIST() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const SCHEDULE_PATH = path.join(__dirname, 'blog-schedule.json');

function readSchedule() {
  try {
    const parsed = JSON.parse(fs.readFileSync(SCHEDULE_PATH, 'utf8'));
    return {
      startedOn: parsed.startedOn || null,
      lastGeneratedOn: parsed.lastGeneratedOn || null,
      generatedCount: Number(parsed.generatedCount) || 0,
    };
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn(`Could not read ${SCHEDULE_PATH}: ${error.message}`);
    return { startedOn: null, lastGeneratedOn: null, generatedCount: 0 };
  }
}

function writeSchedule(schedule) {
  fs.writeFileSync(SCHEDULE_PATH, `${JSON.stringify(schedule, null, 2)}\n`);
}

function parseISODate(value) {
  const [year, month, day] = String(value).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function daysBetween(startISO, endISO) {
  return Math.round((parseISODate(endISO) - parseISODate(startISO)) / 86400000);
}

// Days 1-3 (indices 0-2) are daily; from day 4 onward, post on even indices (days 5, 7, 9...).
function isScheduledDay(startISO, todayISO) {
  const index = daysBetween(startISO, todayISO);
  if (index < 0) return false;
  if (index < 3) return true;
  return index % 2 === 0;
}

function readBlogs() {
  if (!fs.existsSync(BLOGS_PATH)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(BLOGS_PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error(`Existing ${BLOGS_PATH} is not valid JSON: ${error.message}`);
    process.exit(1);
  }
}

function writeBlogs(blogs) {
  fs.writeFileSync(BLOGS_PATH, `${JSON.stringify(blogs, null, 2)}\n`);
}

function parseJson(text) {
  let cleaned = String(text).replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    // Fall back to the first {...} object in the response.
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch (_) {
        /* fall through */
      }
    }
    throw new Error('Could not parse JSON from the model response');
  }
}

async function fetchTopic(index) {
  if (!CONFIG.googleKey || !CONFIG.googleCx) return null;
  const query = `${pick(NICHE_TOPICS, index)} India 2026`;
  const url = new URL('https://www.googleapis.com/customsearch/v1');
  url.searchParams.set('key', CONFIG.googleKey);
  url.searchParams.set('cx', CONFIG.googleCx);
  url.searchParams.set('q', query);
  url.searchParams.set('num', '3');
  url.searchParams.set('safe', 'off');

  const res = await fetch(url, { headers: { 'User-Agent': 'portfolio-auto-blog/1.0' } });
  if (!res.ok) throw new Error(`Google Custom Search HTTP ${res.status}`);
  const data = await res.json();
  const items = data.items || [];
  const item = items.find((entry) => entry && entry.title && entry.link) || items[0];
  if (!item) return null;
  return { title: item.title, sourceUrl: item.link, query };
}

function buildPrompt(topic, avoid) {
  const avoidList = [...avoid].slice(-60);
  return [
    'You are a senior blog writer for an Indian student and tech portfolio.',
    'Write ONE complete blog post in HINGLISH (Roman Hindi mixed with English tech terms),',
    'friendly and practical, aimed at Indian students and early-career learners.',
    '',
    `Topic idea: ${topic.title}`,
    topic.sourceUrl ? `Reference source: ${topic.sourceUrl}` : '',
    `Tag must be one of: ${TAGS.join(' | ')}`,
    '',
    'Rules:',
    '- Language: Hinglish. Do not write pure Hindi or pure English only.',
    '- Tone: helpful, conversational, no fluff.',
    '- Length: 900-1400 words.',
    '- Content format: Markdown. Use ## for section headings, - for bullets, 1. for numbered steps.',
    '- Do NOT use HTML tags. Do NOT wrap the whole post in a code block.',
    '- Give a new, specific title. Do NOT reuse or closely paraphrase any existing title/slug below.',
    '- description: exactly two short lines (two sentences), separated by a newline, max 180 characters total.',
    '- slug: lowercase, hyphen-separated, 3-8 words, no spaces or special characters.',
    '- title: under 90 characters.',
    '- content: intro, 4-6 sections with ## headings, practical India examples, and a short conclusion.',
    '- Include at least one bullet or numbered list.',
    '- Do not invent statistics, quotes, or claims about real people. Mention tools only generally.',
    '- Return ONLY a JSON object with exactly these keys and no other text:',
    '{"title":"...","tag":"...","description":"...","slug":"...","content":"..."}',
    '- Escape newlines inside content as \\n.',
    '',
    'Existing titles/slugs to avoid:',
    avoidList.length ? avoidList.join('\n') : '(none)',
  ].join('\n');
}

async function callGroq(prompt, model, jsonMode) {
  const body = {
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.9,
    max_tokens: 4096,
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${CONFIG.groqKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    const error = new Error(`Groq HTTP ${res.status}: ${text.slice(0, 300)}`);
    error.status = res.status;
    throw error;
  }
  const data = JSON.parse(text);
  const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw new Error('Groq returned empty content');
  return parseJson(content);
}

function normalizeGenerated(data) {
  if (!data || typeof data !== 'object') throw new Error('Model response is not a JSON object');
  const title = String(data.title || '').trim();
  const content = String(data.content || '').trim();
  if (!title || !content) throw new Error('Model response is missing title or content');

  const rawTag = String(data.tag || '').trim();
  const tag = TAGS.includes(rawTag)
    ? rawTag
    : /career/i.test(rawTag)
      ? 'Student Career Tips'
      : /tech|iot|software|internet/i.test(rawTag)
        ? 'Tech'
        : 'AI Tools';

  return {
    title,
    tag,
    description: String(data.description || '').trim() || `${title} — a practical guide for students and learners in India.`,
    slug: slugify(data.slug || title),
    content,
  };
}

async function generatePost(topic, avoid) {
  const prompt = buildPrompt(topic, avoid);
  const models = [...new Set([CONFIG.groqModel, CONFIG.fallbackModel])];
  let lastError = null;

  for (const model of models) {
    for (const jsonMode of [true, false]) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          return normalizeGenerated(await callGroq(prompt, model, jsonMode));
        } catch (error) {
          lastError = error;
          if (error.status === 401 || error.status === 403) throw error;
          if (error.status === 429) await sleep(2000 * (attempt + 1));
          else if (error.status >= 500) await sleep(1000 * (attempt + 1));
          else if (error.status !== 400 && error.status !== 422) throw error;
        }
      }
    }
  }
  throw lastError || new Error('Groq generation failed');
}

function makeUnique(post, used) {
  let title = String(post.title || '').trim();
  const baseSlug = slugify(post.slug || title) || 'blog-post';
  let slug = baseSlug;
  let suffix = 2;
  while (used.has(normalizeKey(title)) || used.has(normalizeKey(slug))) {
    title = `${title} (${suffix})`;
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  return { ...post, title, slug };
}

async function fetchImage(topic, slug) {
  const fallback = `https://picsum.photos/seed/${encodeURIComponent(slug)}/1200/630`;
  if (!CONFIG.pixabayKey) {
    console.warn('PIXABAY_API_KEY not set — using a seeded placeholder image.');
    return fallback;
  }

  const url = new URL('https://pixabay.com/api/');
  // Pixabay rejects "q" values longer than 100 characters.
  url.searchParams.set('q', String(topic || '').slice(0, 100));
  url.searchParams.set('image_type', 'photo');
  url.searchParams.set('orientation', 'horizontal');
  url.searchParams.set('per_page', '3');
  url.searchParams.set('key', CONFIG.pixabayKey);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Pixabay HTTP ${res.status}`);
    const data = await res.json();
    const hit = (data.hits || []).find((entry) => entry.webformatURL || entry.largeImageURL);
    if (!hit) return fallback;
    return hit.webformatURL || hit.largeImageURL;
  } catch (error) {
    console.warn(`Pixabay image failed (${error.message}) — using a seeded placeholder image.`);
    return fallback;
  }
}

function git(args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
}

function commitBlogs(message) {
  const addArgs = ['portfolio/blogs.json'];
  if (fs.existsSync(SCHEDULE_PATH)) addArgs.push('agent/blog-schedule.json');
  const add = git(['add', ...addArgs]);
  if (add.status !== 0) {
    console.error(add.stderr || 'git add failed');
    return false;
  }
  const status = git(['status', '--porcelain', ...addArgs]);
  if (!status.stdout.trim()) {
    console.log('No changes to commit.');
    return true;
  }
  const commit = git(['commit', '-m', message]);
  if (commit.status !== 0) {
    console.error(commit.stderr || 'git commit failed');
    return false;
  }
  console.log(`Committed: ${message}`);
  return true;
}

function push() {
  const result = git(['push']);
  if (result.status !== 0) {
    console.error(result.stderr || 'git push failed');
    return false;
  }
  console.log('Pushed to origin. Vercel should redeploy.');
  return true;
}

function printHelp() {
  console.log(`
Auto-blog agent

Usage: node agent/auto-blog-agent.js [options]

Options:
  --count <n>       Number of posts to generate (default: 1)
  --schedule        Cadence mode: 3 daily posts, then alternate days (uses agent/blog-schedule.json)
  --now             Force-generate now, ignoring the cadence (updates the schedule state)
  --dry-run          Generate and print, but do not write blogs.json, schedule state or git
  --no-commit       Write blogs.json but do not commit
  --no-push         Commit but do not push
  -h, --help        Show this help

Environment keys:
  GROQ_API_KEY (required), PIXABAY_API_KEY, GOOGLE_API_KEY, GOOGLE_CX
`.trim());
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }

  const dryRun = args.includes('--dry-run');
  const noCommit = args.includes('--no-commit');
  const noPush = args.includes('--no-push');
  const count = Math.max(1, parseInt((() => {
    const eq = args.find((arg) => arg.startsWith('--count='));
    if (eq) return eq.slice('--count='.length);
    const index = args.indexOf('--count');
    return index !== -1 && args[index + 1] ? args[index + 1] : '1';
  })(), 10) || 1);

  if (!CONFIG.groqKey) {
    console.error('Missing GROQ_API_KEY. Add it to .env or export it (in CI, set the GitHub secret).');
    process.exit(1);
  }

  const scheduleMode = args.includes('--schedule');
  const nowMode = args.includes('--now');
  let scheduleState = null;

  if (scheduleMode) {
    scheduleState = readSchedule();
    const today = todayIST();
    if (!scheduleState.startedOn) scheduleState.startedOn = today;
    if (scheduleState.lastGeneratedOn === today) {
      console.log(`Already generated a post today (${today}). Schedule run skipped.`);
      if (dryRun) console.log('(dry run: nothing written)');
      return;
    }
    const index = daysBetween(scheduleState.startedOn, today);
    if (!isScheduledDay(scheduleState.startedOn, today)) {
      console.log(`Not scheduled today (day ${index + 1}: 3 daily, then alternate). Skipping schedule run.`);
      if (dryRun) console.log('(dry run: nothing written)');
      return;
    }
    if (count > 1) {
      console.log('Schedule mode generates 1 post per run; using count=1.');
      count = 1;
    }
    console.log(`Schedule day ${index + 1} (started ${scheduleState.startedOn}): generating 1 post.`);
  }

  let blogs = readBlogs();
  const used = new Set();
  blogs.forEach((post) => {
    if (post.title) used.add(normalizeKey(post.title));
    if (post.slug) used.add(normalizeKey(post.slug));
  });

  const created = [];
  let nextBlogs = blogs;

  for (let index = 0; index < count; index += 1) {
    let topic = null;
    try {
      topic = await fetchTopic(index);
    } catch (error) {
      console.warn(`Google Custom Search unavailable: ${error.message}`);
    }
    if (!topic) {
      topic = { title: pick(NICHE_TOPICS, DAY_INDEX + index), sourceUrl: '', query: '' };
      console.warn('Google Custom Search not configured/empty — using the internal niche topic pool.');
    }

    console.log(`\n[${index + 1}/${count}] Topic: ${topic.title}`);
    if (topic.sourceUrl) console.log(`  source: ${topic.sourceUrl}`);

    let post = null;
    let lastError = null;
    for (let attempt = 0; attempt < 2 && !post; attempt += 1) {
      try {
        const candidate = await generatePost(topic, used);
        if (used.has(normalizeKey(candidate.title)) || used.has(normalizeKey(candidate.slug))) {
          used.add(normalizeKey(candidate.title));
          used.add(normalizeKey(candidate.slug));
          lastError = new Error(`Duplicate title/slug: ${candidate.title}`);
          continue;
        }
        post = candidate;
      } catch (error) {
        lastError = error;
        console.warn(`Generation attempt ${attempt + 1} failed: ${error.message}`);
      }
    }

    if (!post) {
      console.warn(`Skipping post ${index + 1}: ${lastError ? lastError.message : 'unknown error'}`);
      continue;
    }

    post = makeUnique(post, used);
    const image = await fetchImage(post.title, post.slug);
    const entry = {
      title: post.title,
      tag: post.tag,
      description: post.description,
      image,
      date: todayIST(),
      slug: post.slug,
      content: post.content,
    };

    created.push(entry);
    used.add(normalizeKey(entry.title));
    used.add(normalizeKey(entry.slug));
    nextBlogs = [entry, ...nextBlogs].sort((a, b) => String(b.date).localeCompare(String(a.date)));

    console.log(`  ✓ ${entry.title}`);
    console.log(`    slug: /blog/${entry.slug}`);
    console.log(`    image: ${image.slice(0, 160)}`);

    if (!dryRun) writeBlogs(nextBlogs);
  }

  if (dryRun) {
    console.log('\n--- DRY RUN (nothing written or committed) ---');
    console.log(JSON.stringify(created, null, 2));
    return;
  }

  if (!created.length) {
    console.log('\nNo new posts generated. Nothing to commit.');
    return;
  }

  if (!dryRun && (scheduleMode || nowMode)) {
    const state = scheduleMode ? scheduleState : readSchedule();
    state.lastGeneratedOn = todayIST();
    state.generatedCount = (state.generatedCount || 0) + created.length;
    writeSchedule(state);
  }

  writeBlogs(nextBlogs);
  if (!noCommit && !commitBlogs(`chore(blog): add ${created.length} auto-generated post${created.length > 1 ? 's' : ''}`)) {
    process.exitCode = 1;
  } else if (noCommit) {
    console.log('Skipped commit (--no-commit).');
  }
  if (!noPush) {
    if (!push()) process.exitCode = 1;
  } else {
    console.log('Skipped push (--no-push).');
  }
}

main().catch((error) => {
  console.error(`Auto-blog agent failed: ${error.message}`);
  process.exit(1);
});