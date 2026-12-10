# Auto-Blog Automation System — Setup Guide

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
3. Verify: `blogs` table has new columns, `notifications` table exists

### Step 2: Deploy Edge Function
1. Go to Supabase Dashboard → Edge Functions
2. Create new function: `auto-blog-scheduler`
3. Paste contents of `supabase/functions/auto-blog-scheduler/index.ts`
4. Deploy

### Step 3: Set Edge Function Secrets
In Supabase Dashboard → Edge Functions → `auto-blog-scheduler` → Settings → Environment Variables:

| Variable | Value | Source |
|----------|-------|--------|
| `AI_API_KEY` | `gsk_...` | Groq Console |
| `AI_API_URL` | `https://api.groq.com/openai/v1/chat/completions` | Fixed |
| `AI_MODEL` | `openai/gpt-oss-120b` | Or your choice |
| `SITE_URL` | `https://yourdomain.com` | Your portfolio URL |
| `SUPABASE_URL` | Auto-filled | Dashboard |
| `SUPABASE_SERVICE_ROLE_KEY` | Auto-filled | Dashboard |
| `CRON_SECRET` | **Generate a random 32-char string** | `openssl rand -hex 16` |

### Step 4: Configure Cron Job
1. Run `supabase/cron_auto_blog.sql` in SQL Editor
2. **Replace placeholders:**
   - `YOUR_PROJECT_REF` → Your project ref (from dashboard URL)
   - `YOUR_ANON_KEY` → Anon public key (Settings → API)
   - `CRON_SECRET_PLACEHOLDER` → Same `CRON_SECRET` from Step 3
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