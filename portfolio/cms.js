(function () {
  const url = window.PORTFOLIO_SUPABASE_URL || 'https://ytifshsbiqtntgjshqpm.supabase.co';
  const key = window.PORTFOLIO_SUPABASE_KEY || 'sb_publishable_G9RXhsTAqSDPOIs0Sbbe3g_THoGdzJc';
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const SITE_URL = window.PORTFOLIO_SITE_URL || 'https://jyotiyadav812-yadav.github.io/my-portfolio/';

  window.portfolioSendMessage = async function (payload) {
    try {
      const response = await fetch(`${url}/rest/v1/messages`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify(payload),
      });
      return response.ok;
    } catch (error) {
      console.warn('Message could not be saved to Supabase', error);
      return false;
    }
  };

  function replaceArray(target, next) {
    target.splice(0, target.length, ...next);
  }

  function normalizeNavItems(items) {
    const seen = new Set();
    const result = [];
    items.forEach((item) => {
      if (item.visible === false) return;
      const label = String(item.label || '').trim();
      let link = String(item.url || '#').trim() || '#';
      if (/^#?\/?blog\/?$/i.test(link) || (/^blog$/i.test(label) && link === '#')) link = '#/blog';
      const key = link.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      result.push({ label, url: link });
    });
    return result;
  }

  async function readTable(table, query) {
    const response = await fetch(`${url}/rest/v1/${table}?${query}`, { headers, cache: 'no-store' });
    if (!response.ok) throw new Error(`${table}: ${response.status}`);
    return response.json();
  }

  function applyStyle(style) {
    const font = style.font || 'Plus Jakarta Sans';
    const primary = /^#[0-9a-f]{6}$/i.test(style.primary || '') ? style.primary : '#8B5CF6';
    const accent = /^#[0-9a-f]{6}$/i.test(style.accent || '') ? style.accent : '#67DDF5';
    const family = font.replace(/\s/g, '+');

    let fontLink = document.getElementById('cms-google-font');
    if (!fontLink) {
      fontLink = document.createElement('link');
      fontLink.id = 'cms-google-font';
      fontLink.rel = 'stylesheet';
      document.head.appendChild(fontLink);
    }
    fontLink.href = `https://fonts.googleapis.com/css2?family=${family}:wght@400;500;600;700;800&display=swap`;

    let css = document.getElementById('cms-style');
    if (!css) {
      css = document.createElement('style');
      css.id = 'cms-style';
      document.head.appendChild(css);
    }
    css.textContent = `
      :root{--pur:${primary};--cy:${accent};--lav:color-mix(in srgb,${primary} 55%,white);--font-body:"${font}",system-ui,sans-serif;--font-heading:"${font}",system-ui,sans-serif}
      body,button,input,textarea{font-family:var(--font-body)!important}
      h1,h2,h3{font-family:var(--font-heading)!important}
      .grad{background:linear-gradient(90deg,var(--pur),var(--cy),var(--lav),var(--pur))!important;background-size:300% 100%!important;-webkit-background-clip:text!important;background-clip:text!important}
      .caret{color:var(--pur)!important}
      [class*="text-[#8B5CF6]"]{color:var(--pur)!important}
      [class*="bg-[#8B5CF6]"]{background-color:var(--pur)!important}
      [class*="border-[#B69CFF]"]{border-color:var(--lav)!important}
      [class*="from-[#8B5CF6]"]{--tw-gradient-from:var(--pur)!important;--tw-gradient-stops:var(--tw-gradient-from),var(--tw-gradient-to)!important}
      [class*="from-[#B69CFF]"]{--tw-gradient-from:var(--lav)!important;--tw-gradient-stops:var(--tw-gradient-from),var(--tw-gradient-to)!important}
      [class*="to-[#B69CFF]"]{--tw-gradient-to:var(--lav)!important}
      [class*="to-[#67DDF5]"],[class*="via-[#67DDF5]"]{--tw-gradient-to:var(--cy)!important;--tw-gradient-via:var(--cy)!important}
    `;
  }

  function applyContent(content, projects) {
    const site = content.site || {};
    const hero = content.hero || {};
    const profile = content.profile || {};
    const contact = content.contact || {};
    const footer = content.footer || {};
    const skills = content.skills || {};
    const tools = content.tools || {};
    const education = content.education || {};
    const faq = content.faq || {};
    const nav = content.nav || {};
    const blogs = content.blogs || {};

    if (Array.isArray(nav.items)) {
      D.navItems = normalizeNavItems(nav.items);
    }

    D.siteName = site.name || profile.name || D.siteName;
    D.heroName = hero.name || profile.name || D.siteName;
    D.heroGreeting = hero.greeting || 'Hi,';
    D.heroBadge = hero.badge;
    D.heroSubtitle = hero.subtitle;
    D.heroDescription = hero.description;
    D.heroPrimaryText = hero.primary_text;
    D.heroPrimaryLink = hero.primary_link;
    D.heroSecondaryText = hero.secondary_text;
    D.heroSecondaryLink = hero.secondary_link;
    D.heroTags = Array.isArray(hero.tags) && hero.tags.length
      ? hero.tags.map((tag) => [tag.label || '', tag.color || '#8B5CF6'])
      : null;
    if (hero.image_url) D.photo = hero.image_url;

    if (site.title) document.title = site.title;
    if (site.description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', site.description);
    }

    if (Array.isArray(profile.titles) && profile.titles.length) D.titles = profile.titles;
    if (profile.about) D.about = profile.about;
    if (profile.photo_url) {
      D.photo = profile.photo_url;
      D.photoFull = profile.photo_url;
    }
    if (profile.photo_wide_url) D.photoWide = profile.photo_wide_url;
    if (profile.caption) D.caption = profile.caption;
    if (profile.showcase_caption) D.showcaseCaption = profile.showcase_caption;

    if (Array.isArray(skills.items) && skills.items.length) {
      replaceArray(
        SKILLS,
        skills.items.map((item) => [item.name || '', item.description || '', item.icon || '✦'])
      );
    }
    if (Array.isArray(skills.soft_skills) && skills.soft_skills.length) D.softSkills = skills.soft_skills;
    if (Array.isArray(skills.marquee) && skills.marquee.length) D.marquee = skills.marquee;

    if (Array.isArray(tools.items) && tools.items.length) {
      const heroNames = HERO.map((item) => item[0]);
      replaceArray(
        TOOLS,
        tools.items.map((item) => [item.name || '', item.description || '', item.color || '#8B5CF6'])
      );
      replaceArray(
        HERO,
        heroNames.map((name) => TOOLS.find((tool) => tool[0] === name)).filter(Boolean)
      );
      if (!D.logoImg) D.logoImg = {};
      tools.items.forEach((item) => {
        if (item.logo_url && item.name) D.logoImg[LK(item.name)] = item.logo_url;
      });
    }
    D.showcase = {
      title: tools.showcase_title,
      text: tools.showcase_text,
      quote: tools.quote,
      chips: Array.isArray(tools.chips) ? tools.chips : [],
    };

    if (Array.isArray(projects) && projects.length) {
      D.projects = projects.map((project) => [
        project.title || '',
        project.description || '',
        project.gradient || '#8B5CF6,#67DDF5',
        project.emoji || '✦',
        project.link || '',
        project.image_url || '',
      ]);
    }

    if (Array.isArray(education.items) && education.items.length) {
      D.edu = education.items.map((item) => ({
        title: item.title || item.degree || item.school || '',
        place: item.school || item.place || '',
        year: item.year || '',
        score: item.score === null || item.score === undefined || item.score === '' ? null : Number(item.score),
        tag: item.tag || 'Journey',
        tagline: item.tagline || item.degree || '',
        emoji: item.emoji || '✦',
        icon: item.icon || '✦',
        grow: item.grow || '🌱',
        chips: Array.isArray(item.chips) ? item.chips : [],
      }));
    }
    if (education.intro) D.eduIntro = education.intro;

    if (Array.isArray(faq.items) && faq.items.length) {
      D.faq = faq.items.map((item) => [item.icon || '✦', item.question || '', item.answer || '']);
    }

    if (Array.isArray(blogs.items) && blogs.items.length) {
      D.blogs = blogs.items
        .filter((b) => b.status === 'published' || b.status == null || b.is_published !== false)
        .map((b) => ({
          id: b.id,
          title: b.title || '',
          description: b.description || '',
          content: b.content || '',
          image_url: b.image_url || '',
          category: b.category || 'General',
          slug: b.slug || '',
          sort_order: b.sort_order || 0,
        }))
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    }

    if (contact.email) D.email = contact.email;
    if (contact.phone) {
      D.phone = contact.phone;
      D.phoneHref = 'tel:' + contact.phone.replace(/[^\d+]/g, '');
    }
    [
      ['linkedin', 'LinkedIn'],
      ['github', 'GitHub'],
      ['instagram', 'Instagram'],
      ['health', 'Health'],
    ].forEach(([key, label]) => {
      if (contact[key]) D.links[label] = contact[key];
    });
    if (contact.intro) D.contactIntro = contact.intro;
    if (contact.form_note) D.formNote = contact.form_note;

    D.footerInfo = footer;
    if (footer.logo_url) D.footerLogo = footer.logo_url;
    if (Array.isArray(footer.links) && footer.links.length) D.footerLinks = footer.links;
    if (Array.isArray(footer.expertise) && footer.expertise.length) D.footerExpertise = footer.expertise;

    if (content.style) applyStyle(content.style);
  }

  function setMeta(selector, attr, value) {
    if (!value) return;
    let el = document.head.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      const m = selector.match(/\[(name|property)="([^"]+)"\]/);
      if (m) el.setAttribute(m[1], m[2]);
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  }

  function applySeo(settings, content) {
    const site = content.site || {};
    const contact = content.contact || {};
    const seoTitle = settings.seo_title || site.title || document.title;
    const seoDesc = settings.seo_description || site.description || '';
    const ogImage = settings.og_image_url || '';

    if (seoTitle) document.title = seoTitle;
    setMeta('meta[name="description"]', 'content', seoDesc);
    setMeta('meta[name="keywords"]', 'content', settings.keywords || '');
    setMeta('meta[property="og:title"]', 'content', seoTitle);
    setMeta('meta[property="og:description"]', 'content', seoDesc);
    setMeta('meta[property="og:url"]', 'content', SITE_URL);
    setMeta('meta[property="og:image"]', 'content', ogImage);
    setMeta('meta[name="twitter:title"]', 'content', seoTitle);
    setMeta('meta[name="twitter:description"]', 'content', seoDesc);
    setMeta('meta[name="twitter:image"]', 'content', ogImage);

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', SITE_URL);

    const sameAs = [contact.linkedin, contact.github, contact.instagram].filter(Boolean);
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: site.name || 'Jyoti Yadav',
      jobTitle: 'Aspiring Web Developer',
      url: SITE_URL,
    };
    if (sameAs.length) schema.sameAs = sameAs;
    let ld = document.getElementById('cms-jsonld');
    if (!ld) {
      ld = document.createElement('script');
      ld.id = 'cms-jsonld';
      ld.setAttribute('type', 'application/ld+json');
      document.head.appendChild(ld);
    }
    ld.textContent = JSON.stringify(schema);
  }

  async function init() {
    const [rows, projects, blogRows] = await Promise.all([
      readTable('site_content', 'select=key,value'),
      readTable('projects', 'select=title,description,image_url,link,gradient,emoji,sort_order&order=sort_order.asc'),
      readTable('blogs', 'select=*&order=sort_order.asc,created_at.asc'),
    ]);
    const content = {};
    rows.forEach((row) => {
      content[row.key] = row.value || {};
    });
    if (Array.isArray(blogRows)) content.blogs = { items: blogRows };
    applyContent(content, projects);

    // SEO settings are best-effort: a missing table/column must not break content.
    try {
      const settingsRows = await readTable('site_settings', 'select=seo_title,seo_description,og_image_url,keywords&id=eq.1');
      applySeo(Array.isArray(settingsRows) ? settingsRows[0] || {} : {}, content);
    } catch (seoError) {
      console.warn('SEO settings unavailable', seoError);
    }

    if (window.__renderCMS) window.__renderCMS();
    document.documentElement.dataset.cms = 'ready';
  }

  init().catch((error) => {
    console.warn('Portfolio is using its built-in content', error);
  });
})();
