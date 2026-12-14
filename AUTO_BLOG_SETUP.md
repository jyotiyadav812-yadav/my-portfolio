# Auto-Blog Automation System — Setup Guide

## API Keys — Kitni aur kaun si chahiye?

### Zaroori (3)

| # | Key / Secret | Kahan se milegi | Kahan daalni hai |
|---|--------------|-----------------|------------------|
| 1 | `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | Supabase project settings — Edge Function deploy karte waqt **automatically mil jaati hain** | Manually kuch nahi karna |
| 2 | `AI_API_KEY` (Groq) | [console.groq.com](https://console.groq.com) — free account banao → API Keys → Create | Supabase Dashboard → Edge Functions → Secrets |
| 3 | `CRON_SECRET` | Koi account nahi chahiye — khud generate karo: `openssl rand -hex 16` | Supabase Secrets **aur** `cron_auto_blog.sql` dono me same value |

> Note: Supabase publishable/anon key pehle se repo (`portfolio/cms.js`) me hai — uske bina site DB read nahi kar sakti.

### Recommended (2, free)

| # | Key | Kahan se milegi | Kaam |
|---|-----|-----------------|------|
| 4 | `PEXELS_API_KEY` (ya `UNSPLASH_ACCESS_KEY`) | [pexels.com/api](https://www.pexels.com/api/) / [unsplash.com/developers](https://unsplash.com/developers) | Auto cover image. Purana `source.unsplash.com` band ho chuka hai, isliye ab official API use hoti hai. Key na ho to `ogimage.png` fallback lagta hai. |
| 5 | `DEPLOY_HOOK_URL` (Vercel) | Vercel → Project → Settings → Git → Deploy Hooks → Create Hook | Auto-publish ke baad static blog page + sitemap rebuild hota hai (SEO ke liye). |

### Optional — Blogger cross-posting (agar portfolio ke saath Blogger par bhi post karna hai)

| # | Key | Kahan se milegi |
|---|-----|-----------------|
| 6 | `BLOGGER_CLIENT_ID` + `BLOGGER_CLIENT_SECRET` | Google Cloud Console → APIs & Services → Credentials → OAuth Client |
| 7 | `BLOGGER_REFRESH_TOKEN` + `BLOGGER_BLOG_ID` | `node get-refresh-token.js <code>` se token; Blog ID Blogger dashboard URL me |

> Blogger wala `blogger-callback` Edge Function abhi repo me nahi hai — portfolio auto-blog ke liye iski zaroorat nahi, sirf cross-posting ke liye banana padega.

**Short answer:** sirf **1 account (Groq)** banana hai. Supabase keys already hain, `CRON_SECRET` khud generate hota hai. Pexels + Vercel hook optional hain.

---

## Files Created/Modified

### 1. Edge Function (Deploy via Supabase Dashboard)
**File:** `supabase/functions/auto-blog-scheduler/index.ts`
- Full automation pipeline: topic selection → outline → full blog → SEO → cover image → draft/scheduled
- Validates all 14 SEO checks before auto-publish
- 48-hour delay before publish (status: `scheduled` → auto `published`)
- Respects `auto_publish_enabled` setting and `paused_until`
- Weekly limit: 1 blog/week, max 2 scheduled at once
- Groq rate limit handling (429 retry with backoff)
- Adds disclaimer: "Is blog ke facts apne aap check nahi hue..."

### 2. Database Migration
**File:** `supabase/migrations/009_auto_blog_automation.sql`
- Adds `auto_published`, `needs_review`, `seo_checks` to `blogs` table
- Creates `notifications` table with RLS
- Adds `blog_automation` site_content key for settings

### 3. Admin Panel Updates
**File:** `admin-panel/src/pages/BlogManager.jsx`
- Auto-publish ON/OFF toggle (persisted in DB)
- "Pause for 1 week" / "Resume" buttons
- "Trigger Now" manual run button
- Notifications bell with unread count
- "Auto" label (⚡) on auto-published posts
- "Unpublish" button for auto-published posts (with delete guard)
- "Needs review" badge when SEO checks fail

### 4. Cron SQL
**File:** `supabase/cron_auto_blog.sql`
- pg_cron + pg_net setup
- Runs Mon/Wed/Fri 9 AM IST
- **PLACEHOLDER:** Replace `YOUR_PROJECT_REF`, `YOUR_ANON_KEY`, `CRON_SECRET_PLACEHOLDER`

---

## Deployment Steps

### Step 1: Run Migration
1. Go to Supabase Dashboard → SQL Editor
2. Run `supabase/migrations/009_auto_blog_automation.sql`
   (or re-run the updated `supabase/setup_all.sql`, which now includes the same block)
3. Verify: `blogs` table has `auto_published`, `needs_review`, `seo_checks`; `notifications` table exists; `status` check allows `scheduled`

> Purani 009 file ki pehli line corrupt thi (`uto-blog...`), isliye migration fail hota tha. Ab fix kar diya gaya hai.

### Step 2: Deploy Edge Functions
1. Go to Supabase Dashboard → Edge Functions
2. Create + deploy `auto-blog-scheduler` → paste `supabase/functions/auto-blog-scheduler/index.ts`
3. Create + deploy `ai-blog-agent` → paste `supabase/functions/ai-blog-agent/index.ts` (manual AI writing in Blog Manager)
4. Both functions need the secrets from Step 3.

### Step 3: Set Edge Function Secrets
In Supabase Dashboard → Edge Functions → `auto-blog-scheduler` → Settings → Environment Variables:

| Variable | Value | Source |
|----------|-------|--------|
| `AI_API_KEY` | `gsk_...` | Groq Console |
| `AI_API_URL` | `https://api.groq.com/openai/v1/chat/completions` | Fixed |
| `AI_MODEL` | `openai/gpt-oss-120b` | Or your choice |
| `SITE_URL` | `https://my-portfolio-portfolio-psi.vercel.app` | Your portfolio URL |
| `SUPABASE_URL` | Auto-filled | Dashboard |
| `SUPABASE_SERVICE_ROLE_KEY` | Auto-filled | Dashboard |
| `CRON_SECRET` | **Generate a random 32-char string** | `openssl rand -hex 16` |
| `PEXELS_API_KEY` | Pexels API key (free) | Optional — auto cover images |
| `UNSPLASH_ACCESS_KEY` | Unsplash access key (free) | Optional — alternative image source |
| `DEPLOY_HOOK_URL` | Vercel deploy hook URL | Optional — rebuild static blog after publish |

> Both `ai-blog-agent` and `auto-blog-scheduler` read these secrets; set them once at project level.

### Step 4: Configure Cron Job
1. Run `supabase/cron_auto_blog.sql` in SQL Editor
2. Project ref + publishable key already filled in. **Only replace `CRON_SECRET_PLACEHOLDER`** with the same `CRON_SECRET` from Step 3.
3. Verify: `select * from cron.job;`

### Step 5: Test (Auto-Publish OFF)
1. Open Admin Panel → Blog Manager
2. Verify: Auto-publish toggle shows **OFF**
3. Click **"Trigger Now"**
4. Check:
   - New blog appears as **Draft** (not scheduled)
   - Notification appears in bell
   - SEO checks shown in toast
5. Edit the draft → verify "Auto" label NOT shown
6. Publish manually → verify normal flow works

### Step 6: Enable Auto-Publish
1. Toggle **Auto-publish ON**
2. Click **"Trigger Now"** again
3. Verify:
   - Blog status = **Scheduled** (not Draft)
   - `published_at` = 48 hours from now
   - Notification says "will publish on [date]"
   - "Auto" label (⚡) will appear after publish
4. Wait 48 hours OR manually run publish check:
   ```sql
   -- In SQL Editor, force publish due posts:
   update blogs set status = 'published' where status = 'scheduled' and published_at <= now();
   ```

---

## Verification Checklist

| Feature | Test |
|---------|------|
| Auto-publish OFF → Draft | ✅ Trigger Now creates Draft |
| Auto-publish ON → Scheduled | ✅ Trigger Now creates Scheduled (48h) |
| 14 SEO checks block publish | ✅ Fail one check → Draft + "Needs review" |
| All checks pass → Scheduled | ✅ All green → Scheduled |
| Pause button works | ✅ Pause → cron skipped for 1 week |
| Resume works | ✅ Resume → cron runs again |
| Notifications appear | ✅ Bell shows count, click to read |
| "Auto" label on published | ✅ ⚡ Auto badge on post list |
| Unpublish button works | ✅ Click → password → Draft |
| Weekly limit enforced | ✅ 2nd trigger same week → skipped |
| Duplicate topic blocked | ✅ Same focus_keyword → skipped |
| Experience notes used | ✅ Blog contains 2+ real notes |
| Disclaimer added | ✅ "Is blog ke facts apne aap check..." at end |

---

## Important Notes

### Automation behaviour
- Bot kabhi bhi "Facts Checked" box khud tick nahi karta. Isliye woh human-only check auto-schedule gate se exclude hai — baaki 13 machine checks pass hone par post **Scheduled** hota hai aur 48 ghante review window milti hai.
- Cover image: `PEXELS_API_KEY` → Pexels, warna `UNSPLASH_ACCESS_KEY` → Unsplash, warna `ogimage.png` fallback. (`source.unsplash.com` service band hai.)
- Publish hone ke baad `DEPLOY_HOOK_URL` set ho to Vercel rebuild trigger hota hai, jisse `/blog/:slug` ka static page aur sitemap update ho jaate hain.

### Security
- **No keys in code** — all secrets in Supabase Dashboard
- `CRON_SECRET` protects cron endpoint from public calls
- Edge Function verifies `x-cron-secret` header
- Admin-only RLS on all tables

### Groq Free Limits
- 8,000 tokens/minute
- 14,400 requests/day
- Function handles 429 with retry-after backoff
- Max tokens per call: outline=1500, blog=4500, SEO=1500

### Customization
- **Topics:** Edit `TOPIC_POOL` in Edge Function
- **Experience notes:** Add to each topic object (min 3 per topic)
- **Schedule:** Change cron expression in `cron_auto_blog.sql`
- **Weekly limit:** Change `thisWeek >= 1` in function
- **Delay:** Change `48 * 60 * 60 * 1000` (ms) in function

### Monitoring
- Check Edge Function logs in Dashboard
- `cron.job_run_details` for cron execution history
- Notifications table for admin alerts
- Blog `seo_checks` JSON for debugging failures

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Cron not running | Check `cron.job_run_details` for errors; verify pg_net extension |
| Function 403 | Verify `CRON_SECRET` matches in SQL and Dashboard |
| AI timeout | Increase `max_tokens` or check Groq status |
| Duplicate blogs | Check `focus_keyword` uniqueness in `pickFreshTopic` |
| Notifications not showing | Verify `notifications` table RLS policies |
| Auto-publish not working | Check `auto_publish_enabled` in `site_content`; verify `paused_until` not future |

---

## Rollback
If needed:
```sql
-- Disable cron
select cron.unschedule('auto-blog-scheduler');

-- Disable auto-publish
update site_content set value = '{"auto_publish_enabled": false, "paused_until": null}' where key = 'blog_automation';

-- Revert migration (careful - drops notifications table)
-- drop table if exists notifications;
-- alter table blogs drop column if exists auto_published, drop column if exists needs_review, drop column if exists seo_checks;
```