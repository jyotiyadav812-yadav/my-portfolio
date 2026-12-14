import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const cronSecret = Deno.env.get('CRON_SECRET') ?? '';

const bloggerClientId = Deno.env.get('BLOGGER_CLIENT_ID') ?? '';
const bloggerClientSecret = Deno.env.get('BLOGGER_CLIENT_SECRET') ?? '';
const bloggerRefreshToken = Deno.env.get('BLOGGER_REFRESH_TOKEN') ?? '';
const bloggerBlogId = Deno.env.get('BLOGGER_BLOG_ID') ?? '';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const SYNC_KEY = 'blogger_sync';
const BLOG_COLUMNS =
  'id,title,slug,content,image_url,image_alt_text,category,tags,published_at,hide_from_google';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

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

type BlogPost = {
  id: number;
  title: string;
  slug: string;
  content: string | null;
  image_url: string | null;
  image_alt_text: string | null;
  category: string | null;
  tags: unknown;
  published_at: string | null;
  hide_from_google: boolean | null;
};

type SyncEntry = {
  blogger_post_id: string;
  url?: string;
  synced_at: string;
};

type SyncState = {
  synced: Record<string, SyncEntry>;
};

type InsertResult = {
  id: string;
  url?: string;
  published?: string;
};

let cachedAccessToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.value;
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: bloggerClientId,
      client_secret: bloggerClientSecret,
      refresh_token: bloggerRefreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = (await response.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  } | null;

  if (!response.ok || !data?.access_token) {
    const reason = data?.error_description || data?.error || `HTTP ${response.status}`;
    throw new Error(`Blogger token refresh failed: ${reason}`);
  }

  const expiresIn = Number(data.expires_in) || 3600;
  cachedAccessToken = {
    value: data.access_token,
    expiresAt: Date.now() + Math.max(60, expiresIn) * 1000,
  };
  return cachedAccessToken.value;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildContent(blog: BlogPost): string {
  const content = (blog.content ?? '').trim();
  const imageUrl = (blog.image_url ?? '').trim();
  if (!imageUrl || content.includes(imageUrl)) return content;

  const alt = blog.image_alt_text || blog.title;
  const image = `<p><img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(alt)}" style="max-width:100%;height:auto;" /></p>`;
  return content ? `${image}\n${content}` : image;
}

function buildLabels(blog: BlogPost): string[] {
  const labels: string[] = [];
  const add = (value: unknown) => {
    if (typeof value !== 'string') return;
    const label = value.trim().slice(0, 100);
    if (!label || labels.includes(label)) return;
    labels.push(label);
  };

  add(blog.category);
  if (Array.isArray(blog.tags)) blog.tags.forEach(add);
  return labels.slice(0, 5);
}

async function insertBloggerPost(accessToken: string, blog: BlogPost): Promise<InsertResult> {
  const payload: Record<string, unknown> = {
    title: (blog.title ?? '').trim(),
    content: buildContent(blog),
  };

  const labels = buildLabels(blog);
  if (labels.length > 0) payload.labels = labels;

  const response = await fetch(
    `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(bloggerBlogId)}/posts?isDraft=false`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  const data = (await response.json().catch(() => null)) as {
    id?: string;
    url?: string;
    published?: string;
    error?: { message?: string };
  } | null;

  if (!response.ok || !data?.id) {
    const reason = data?.error?.message || `HTTP ${response.status}`;
    const error = new Error(`Blogger insert failed: ${reason}`) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  return { id: String(data.id), url: data.url, published: data.published };
}

async function insertWithTokenRefresh(blog: BlogPost): Promise<InsertResult> {
  try {
    return await insertBloggerPost(await getAccessToken(), blog);
  } catch (err) {
    if ((err as { status?: number }).status !== 401) throw err;
    cachedAccessToken = null;
    return insertBloggerPost(await getAccessToken(), blog);
  }
}

async function loadSyncState(): Promise<SyncState> {
  const { data, error } = await supabase
    .from('site_content')
    .select('value')
    .eq('key', SYNC_KEY)
    .maybeSingle();

  if (error) throw new Error(`Failed to read sync state: ${error.message}`);

  const value = data?.value as Partial<SyncState> | null;
  if (value && typeof value === 'object' && value.synced && typeof value.synced === 'object') {
    return { synced: value.synced };
  }
  return { synced: {} };
}

async function saveSyncState(state: SyncState): Promise<void> {
  const { error } = await supabase
    .from('site_content')
    .upsert({ key: SYNC_KEY, value: state }, { onConflict: 'key' });

  if (error) throw new Error(`Failed to save sync state: ${error.message}`);
}

async function loadCandidates(blogId: number | null, since: string | null): Promise<BlogPost[]> {
  let query = supabase
    .from('blogs')
    .select(BLOG_COLUMNS)
    .eq('status', 'published');

  if (blogId !== null) query = query.eq('id', blogId);
  if (since) query = query.gte('published_at', since);

  const { data, error } = await query
    .order('published_at', { ascending: true })
    .order('id', { ascending: true });

  if (error) throw new Error(`Failed to load blogs: ${error.message}`);
  return (data ?? []) as BlogPost[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('authorization') ?? '';
  const cronSecretHeader = req.headers.get('x-cron-secret') ?? '';
  const isCronCall = cronSecret && (authHeader.includes(cronSecret) || cronSecretHeader === cronSecret);

  if (!isCronCall && !(await isAdmin(req))) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const missing = [
    ['SUPABASE_URL', supabaseUrl],
    ['SUPABASE_SERVICE_ROLE_KEY', supabaseServiceKey],
    ['BLOGGER_CLIENT_ID', bloggerClientId],
    ['BLOGGER_CLIENT_SECRET', bloggerClientSecret],
    ['BLOGGER_REFRESH_TOKEN', bloggerRefreshToken],
    ['BLOGGER_BLOG_ID', bloggerBlogId],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    return json({ error: 'Missing function secrets', missing }, 500);
  }

  let body: {
    limit?: number;
    blog_id?: number | string;
    since?: string;
    dry_run?: boolean;
  } = {};

  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed;
  } catch {
    body = {};
  }

  const blogId =
    body.blog_id !== undefined && body.blog_id !== null && body.blog_id !== ''
      ? Number(body.blog_id)
      : null;

  if (blogId !== null && (!Number.isSafeInteger(blogId) || blogId <= 0)) {
    return json({ error: 'Invalid blog_id' }, 400);
  }

  const requestedLimit = Math.min(Math.max(Number(body.limit) || 5, 1), 25);
  const limit = blogId !== null ? 1 : requestedLimit;
  const since = typeof body.since === 'string' && body.since.trim() ? body.since.trim() : null;
  const dryRun = body.dry_run === true;

  try {
    const state = await loadSyncState();
    const candidates = (await loadCandidates(blogId, since)).filter(
      (blog) => !state.synced[String(blog.id)]
    );

    if (dryRun) {
      return json({
        success: true,
        dry_run: true,
        checked: candidates.length,
        candidates: candidates.map((blog) => ({
          blog_id: blog.id,
          title: blog.title,
          slug: blog.slug,
        })),
        synced_total: Object.keys(state.synced).length,
      });
    }

    const published: Array<{
      blog_id: number;
      title: string;
      blogger_post_id: string;
      url?: string;
    }> = [];
    const skipped: Array<{ blog_id: number; title: string; reason: string }> = [];
    const errors: Array<{ blog_id: number; title: string; error: string }> = [];

    for (const blog of candidates.slice(0, limit)) {
      if (blog.hide_from_google) {
        skipped.push({ blog_id: blog.id, title: blog.title, reason: 'Hidden from Google' });
        continue;
      }

      if (!(blog.title ?? '').trim() || !(blog.content ?? '').trim()) {
        skipped.push({ blog_id: blog.id, title: blog.title, reason: 'Missing title or content' });
        continue;
      }

      try {
        const result = await insertWithTokenRefresh(blog);
        state.synced[String(blog.id)] = {
          blogger_post_id: result.id,
          url: result.url,
          synced_at: new Date().toISOString(),
        };
        await saveSyncState(state);
        published.push({
          blog_id: blog.id,
          title: blog.title,
          blogger_post_id: result.id,
          url: result.url,
        });
      } catch (err) {
        const status = (err as { status?: number }).status;
        const message = err instanceof Error ? err.message : 'Unknown error';
        errors.push({ blog_id: blog.id, title: blog.title, error: message });
        if (status === 401 || status === 403 || status === 429) break;
      }
    }

    const response = {
      success: errors.length === 0,
      checked: candidates.length,
      published,
      skipped,
      errors,
      synced_total: Object.keys(state.synced).length,
    };

    return json(response, published.length === 0 && errors.length > 0 ? 502 : 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return json({ error: 'Blogger auto-post failed', detail: message }, 500);
  }
});
