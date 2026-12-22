# my-portfolio

Personal portfolio site (`portfolio/`) and its password-protected admin panel (`admin-panel/`).

See `admin-panel/README.md` for Supabase setup, admin login creation, and deployment instructions.

## Auto-blog agent (daily Hinglish posts)

`agent/auto-blog-agent.js` generates a new blog post, appends it to `portfolio/blogs.json`, then commits/pushes so Vercel redeploys.

Pipeline:

1. **Topic** — Google Custom Search API returns a fresh topic in the niche (AI tools, tech, student career tips for India). Previously used titles/slugs are excluded; if Google keys are missing it falls back to an internal topic pool.
2. **Write** — Groq writes the post in Hinglish and returns JSON: `title`, `tag`, `description` (2 lines), `slug`, `content` (Markdown).
3. **Image** — Pixabay API returns a cover image URL for the topic (seeded placeholder if the key/fetch fails).
4. **Publish** — The post is appended to `portfolio/blogs.json`. The Blog page reads that file and renders the cards; `prerender-blogs.js` also uses it so `/blog/<slug>/` static pages and the sitemap include new posts.

### Keys

| Variable | Where to get it | Required |
|---|---|---|
| `GROQ_API_KEY` | console.groq.com → API Keys → Create key | Yes |
| `PIXABAY_API_KEY` | pixabay.com/api/overview/ → Generate key | No (placeholder image fallback) |
| `GOOGLE_API_KEY` | Google Cloud Console → enable **Custom Search API** → Credentials → Create key | No (internal topic pool fallback) |
| `GOOGLE_CX` | Programmable Search Engine (programmablesearchengine.google.com) → create an engine set to **Search the entire web** → copy the Search engine ID | No (internal topic pool fallback) |

Put them in `.env` (already gitignored) or, for GitHub Actions, as repository secrets: `GROQ_API_KEY`, `PIXABAY_API_KEY`, `GOOGLE_API_KEY`, `GOOGLE_CX`.

### Run locally

```bash
npm install            # repo dependencies (the agent itself uses Node 18+ built-ins)
npm run blog:dry       # generate 1 post, print JSON, write/commit nothing
npm run blog           # generate 1 post, update blogs.json, commit, push -> Vercel deploy
```

Other examples:

```bash
node agent/auto-blog-agent.js --count 3
node agent/auto-blog-agent.js --dry-run --count 2
node agent/auto-blog-agent.js --no-commit    # write blogs.json only
node agent/auto-blog-agent.js --no-push      # commit only
```

Flags: `--count <n>`, `--dry-run`, `--no-commit`, `--no-push`, `-h/--help`.

### GitHub Actions (scheduled)

- Workflow: `.github/workflows/auto-blog.yml`
- Schedule: daily at **09:00 IST** (03:30 UTC)
- Add the four keys as GitHub Actions secrets (Settings → Secrets and variables → Actions), then the workflow runs on schedule.
- Manual run: Actions → Auto Blog Agent → **Run workflow**, choose `count` and `dry_run`.
- On success it commits with `github-actions[bot]` and pushes, triggering Vercel. A dry run writes and commits nothing.

### blogs.json schema

| Field | Type | Notes |
|---|---|---|
| `title` | string | Post title |
| `tag` | string | `AI Tools`, `Tech`, or `Student Career Tips` |
| `description` | string | Two-line summary |
| `image` | string | Cover image URL |
| `date` | string | `YYYY-MM-DD` (IST) |
| `slug` | string | URL slug for `/blog/<slug>/` |
| `content` | string | Markdown body |

The Blog page (`portfolio/index.html`) fetches `/blogs.json`, maps `tag→category`, `description→short_description`, `image→image_url`, `date→published_at`, and merges any Supabase posts not already present (by slug). Existing CMS posts therefore stay visible.

### Notes

- Duplicate protection: generated titles/slugs are checked against `blogs.json`; collisions are regenerated or renamed.
- Content is Markdown. The SPA renders it, and `prerender-blogs.js` converts it to HTML for static pages.
- `.env` is gitignored — never commit keys. Actions uses secrets.
- `portfolio/blogs.json` was seeded with the 8 live posts, including My Lifestyle.
