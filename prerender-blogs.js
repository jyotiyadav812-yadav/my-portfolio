const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');

const SUPABASE_URL = 'https://ytifshsbiqtntgjshqpm.supabase.co';
const SUPABASE_KEY = 'sb_publishable_G9RXhsTAqSDPOIs0Sbbe3g_THoGdzJc';
const SITE_URL = 'https://my-portfolio-portfolio-psi.vercel.app';
const OUTPUT_DIR = path.join(__dirname, 'vercel-dist', 'blog');

async function fetchBlogs() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/blogs?select=*&status=eq.published&order=published_at.desc`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) throw new Error(`Supabase error: ${res.status}`);
  return res.json();
}

function escapeHtml(text) {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function blogDate(value) {
  if (!value) return '';
  const d = new Date(String(value).length <= 10 ? value + 'T00:00:00' : value);
  if (isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function readingTimeText(content, preset) {
  if (preset) return preset;
  if (!content) return '3 min read';
  const words = content.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;
  const minutes = Math.ceil(words / 200);
  return minutes + ' min read';
}

function stripHtml(text) {
  if (!text) return '';
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function blogCover(post) {
  if (post.image_url) {
    return `<img src="${escapeHtml(post.image_url)}" alt="${escapeHtml(post.title || 'Blog cover')}" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:1.7rem;">`;
  }
  return `<div style="width:100%;height:100%;border-radius:1.7rem;background:linear-gradient(135deg,#8B5CF6,#67DDF5);display:flex;align-items:center;justify-content:center;font-size:3rem;">✦</div>`;
}

function markdownToHtml(markdown) {
  const inline = (text) => text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

  const lines = String(markdown).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let list = null;

  const flush = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flush();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      if (list !== 'ul') {
        flush();
        out.push('<ul>');
        list = 'ul';
      }
      out.push(`<li>${inline(bullet[1])}</li>`);
      continue;
    }
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (numbered) {
      if (list !== 'ol') {
        flush();
        out.push('<ol>');
        list = 'ol';
      }
      out.push(`<li>${inline(numbered[1])}</li>`);
      continue;
    }
    flush();
    out.push(`<p>${inline(line)}</p>`);
  }
  flush();
  return out.join('\n');
}

function fetchLocalBlogs() {
  const localPath = path.join(__dirname, 'vercel-dist', 'blogs.json');
  if (!fs.existsSync(localPath)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(localPath, 'utf8'));
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((post) => post && post.slug && post.content)
      .map((post) => ({
        ...post,
        short_description: post.short_description || post.description || '',
        image_url: post.image_url || post.image || '',
        published_at: post.published_at || post.date || '',
        category: post.category || post.tag || '',
        status: 'published',
      }));
  } catch (error) {
    console.warn(`Could not read vercel-dist/blogs.json: ${error.message}`);
    return [];
  }
}

function generateBlogHtml(post) {
  const metaTitle = post.meta_title || post.title;
  const metaDesc = post.meta_description || post.short_description || 'Notes on digital marketing, web development, AI tools and creativity by Jyoti Yadav.';
  const url = `${SITE_URL}/blog/${encodeURIComponent(post.slug)}`;
  const img = post.image_url ? post.image_url : `${SITE_URL}/ogimage.png`;
  const authorName = post.author_name || 'Jyoti Yadav';
  const authorInitials = authorName.split(' ').map(w => w[0]).join('').slice(0, 2);
  const rt = readingTimeText(post.content, post.reading_time);
  const noindex = post.hide_from_google ? 'noindex, follow' : 'index, follow';

  const faqsHtml = Array.isArray(post.faqs) && post.faqs.length
    ? post.faqs.map((faq, i) => `
      <div style="border:1px solid #B69CFF33;border-radius:1rem;background:#F8F7FF;padding:1.5rem;margin-bottom:0.75rem;">
        <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.5rem;">
          <span style="font-size:1.5rem;">${escapeHtml(faq.icon || '❓')}</span>
          <h3 style="font-size:1.1rem;font-weight:bold;margin:0;color:#25243A;">${escapeHtml(faq.question)}</h3>
        </div>
        <p style="margin:0;color:#25243A80;font-size:0.9rem;line-height:1.6;">${escapeHtml(faq.answer)}</p>
      </div>
    `).join('')
    : '';

  const relatedHtml = Array.isArray(post.internal_links) && post.internal_links.length
    ? post.internal_links.map((link) => `
      <a href="${escapeHtml(link.url || '#')}" style="border:1px solid #B69CFF33;border-radius:1rem;background:#F8F7FF;padding:1rem;display:block;text-decoration:none;color:#25243A;">
        <h4 style="font-size:0.95rem;font-weight:bold;color:#8B5CF6;margin:0 0 0.25rem 0;">${escapeHtml(link.title || 'Related post')}</h4>
        <p style="margin:0;font-size:0.75rem;color:#25243A80;">${escapeHtml(link.description || '')}</p>
      </a>
    `).join('')
    : '';

  const rawContent = post.content || '';
  const looksLikeHtml = /^<(?:p|div|h[1-6]|ul|ol|li|blockquote|article|img|br)\b/i.test(rawContent.trim());
  const contentHtml = looksLikeHtml ? rawContent : markdownToHtml(rawContent);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeHtml(metaTitle)} | Jyoti Yadav</title>
<meta name="description" content="${escapeHtml(metaDesc)}">
<meta name="robots" content="${noindex}">
<meta name="googlebot" content="${noindex}">
<link rel="canonical" href="${escapeHtml(url)}">
<meta name="theme-color" content="#8B5CF6">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%238B5CF6'/%3E%3Ctext x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-size='26' font-weight='700' fill='%23fff'%3EJY%3C/text%3E%3C/svg%3E">
<link rel="apple-touch-icon" href="${SITE_URL}/ogimage.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Jyoti Yadav">
<meta property="og:title" content="${escapeHtml(metaTitle)}">
<meta property="og:description" content="${escapeHtml(metaDesc)}">
<meta property="og:url" content="${escapeHtml(url)}">
<meta property="og:image" content="${escapeHtml(img)}">
<meta property="og:image:width" content="1574">
<meta property="og:image:height" content="703">
<meta property="og:image:alt" content="${escapeHtml(post.title || 'Blog cover')}">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@yadavjyoti812">
<meta name="twitter:creator" content="@yadavjyoti812">
<meta name="twitter:title" content="${escapeHtml(metaTitle)}">
<meta name="twitter:description" content="${escapeHtml(metaDesc)}">
<meta name="twitter:image" content="${escapeHtml(img)}">
<meta name="twitter:image:alt" content="${escapeHtml(post.title || 'Blog cover')}">
<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<style>
  :root{--bg:#fff;--bg2:#F8F7FF;--lav:#B69CFF;--pur:#8B5CF6;--cy:#67DDF5;--pink:#FFD6EA;--tx:#25243A}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Plus Jakarta Sans',system-ui,sans-serif;background:var(--bg);color:var(--tx);line-height:1.6}
  .container{max-width:720px;margin:0 auto;padding:2rem 1rem}
  header{text-align:center;margin-bottom:3rem}
  .back-link{display:inline-flex;align-items:center;gap:0.5rem;color:#8B5CF6;text-decoration:none;font-size:0.85rem;font-weight:600;margin-bottom:1rem}
  .meta-bar{display:flex;flex-wrap:wrap;gap:1rem;align-items:center;margin-bottom:2rem;font-size:0.85rem;color:#25243A80}
  .author-badge{display:flex;align-items:center;gap:0.5rem}
  .avatar{width:2rem;height:2rem;border-radius:50%;background:#8B5CF6;color:#fff;display:flex;align-items:center;justify-content:center;font-size:0.8rem;font-weight:bold}
  .author-name{font-weight:bold;color:#25243A}
  .separator{width:1px;height:1rem;background:#B69CFF33;margin:0 0.5rem}
  h1{font-size:2.5rem;font-weight:bold;color:#25243A;margin-bottom:1rem;line-height:1.2}
  h2{font-size:1.75rem;font-weight:bold;color:#25243A;margin:2rem 0 1rem}
  h3{font-size:1.25rem;font-weight:bold;color:#25243A;margin:1.5rem 0 0.75rem}
  p{margin-bottom:1rem;color:#25243A}
  .cover{border-radius:1.5rem;overflow:hidden;margin-bottom:2rem;background:linear-gradient(135deg,#8B5CF6,#67DDF5)}
  .article-content{font-size:1.05rem}
  .article-content h2{font-size:1.5rem}
  .article-content h3{font-size:1.2rem}
  .article-content p{margin-bottom:1.25rem}
  .article-content ul,.article-content ol{margin-bottom:1rem;padding-left:1.5rem}
  .article-content li{margin-bottom:0.4rem}
  .article-content strong{color:#8B5CF6}
  .faqs-section,.related-section{margin:3rem 0}
  .faqs-section h3,.related-section h3{font-size:1.5rem;font-weight:bold;color:#25243A;text-align:center;margin-bottom:1.5rem}
  .back-home{display:inline-flex;align-items:center;gap:0.5rem;color:#8B5CF6;text-decoration:none;font-weight:600;margin-top:2rem}
  .connect-btn{display:inline-flex;align-items:center;gap:0.5rem;background:linear-gradient(90deg,#8B5CF6,#B69CFF);color:#fff;padding:0.75rem 1.5rem;border-radius:2rem;text-decoration:none;font-weight:600;font-size:0.9rem;margin-top:1rem}
  @media(max-width:640px){h1{font-size:2rem}.container{padding:1rem}}
</style>
</head>
<body>
<div class="container">
  <header>
    <a href="${SITE_URL}" class="back-link">← All blog posts</a>
    <h1>${escapeHtml(post.title)}</h1>
    <div class="meta-bar">
      <div class="author-badge">
        <div class="avatar">${authorInitials}</div>
        <span class="author-name">${escapeHtml(authorName)}</span>
      </div>
      <span class="separator"></span>
      <span>${blogDate(post.published_at)}</span>
      ${post.updated_at && post.updated_at !== post.published_at ? `<span class="separator"></span><span>Updated ${blogDate(post.updated_at)}</span>` : ''}
      <span class="separator"></span>
      <span>${rt}</span>
    </div>
  </header>

  <div class="cover">${blogCover(post)}</div>

  <article class="article-content">
    ${contentHtml}
  </article>

  ${faqsHtml ? `<section class="faqs-section"><h3>Frequently Asked Questions</h3>${faqsHtml}</section>` : ''}
  ${relatedHtml ? `<section class="related-section"><h3>Related Posts</h3><div style="display:grid;grid-template-columns:1fr;gap:1rem;">${relatedHtml}</div></section>` : ''}

  <a href="${SITE_URL}" class="back-home">← Back to portfolio</a>
  <a href="mailto:jyotiiyadav812@gmail.com" class="connect-btn">Let's Connect</a>
</div>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  "headline": "${escapeHtml(post.title)}",
  "description": "${escapeHtml(post.short_description || '')}",
  "image": "${escapeHtml(img)}",
  "url": "${escapeHtml(url)}",
  "datePublished": "${post.published_at || new Date().toISOString()}",
  "dateModified": "${post.updated_at || post.published_at || new Date().toISOString()}",
  "author": {"@type": "Person", "name": "${escapeHtml(authorName)}", "url": "${SITE_URL}"},
  "publisher": {"@type": "Organization", "name": "Jyoti Yadav Portfolio", "logo": {"@type": "ImageObject", "url": "${escapeHtml(img)}"}},
  "mainEntityOfPage": {"@type": "WebPage", "@id": "${escapeHtml(url)}"}
}
</script>
</body>
</html>`;
}

async function main() {
  const remoteBlogs = await fetchBlogs();
  const localBlogs = fetchLocalBlogs();
  const bySlug = new Map();
  localBlogs.forEach((post) => bySlug.set(String(post.slug), post));
  remoteBlogs.forEach((post) => {
    if (post.slug && !bySlug.has(String(post.slug))) bySlug.set(String(post.slug), post);
  });
  const blogs = [...bySlug.values()].sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || '')));
  console.log(`Using ${blogs.length} blogs (${localBlogs.length} from blogs.json, ${remoteBlogs.length} from Supabase)`);

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const post of blogs) {
    const slug = post.slug || post.id;
    const dir = path.join(OUTPUT_DIR, slug);
    fs.mkdirSync(dir, { recursive: true });

    const html = generateBlogHtml(post);
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    console.log(`Generated: /blog/${slug}/`);
  }

  console.log('Prerendering complete!');
  writeSitemap(blogs);
}

function writeSitemap(blogs) {
  const SITE_URL = 'https://my-portfolio-portfolio-psi.vercel.app';
  const posts = (blogs || []).filter(p => p.status === 'published');
  const now = new Date().toISOString();
  const urls = [
    { loc: SITE_URL + '/', changefreq: 'monthly', priority: '1.0' },
    { loc: SITE_URL + '/blog', changefreq: 'weekly', priority: '0.8' },
  ].concat(posts.map(p => ({
    loc: SITE_URL + '/blog/' + encodeURIComponent(p.slug || p.id),
    changefreq: 'monthly',
    priority: '0.7',
    lastmod: p.updated_at || p.published_at || now,
  })));
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => `  <url>\n    <loc>${u.loc}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}\n  </url>`).join('\n') +
    '\n</urlset>\n';
  const out = path.join(__dirname, 'vercel-dist', 'sitemap.xml');
  fs.writeFileSync(out, xml);
  console.log('Sitemap written: ' + out);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
