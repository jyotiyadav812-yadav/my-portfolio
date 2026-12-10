import {
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  HelpCircle,
  Image,
  Palette,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import ImageUpload from '../components/ImageUpload';
import Toast from '../components/Toast';
import { useDeleteGuard } from '../contexts/DeleteGuardContext';

const FONTS = [
  'Plus Jakarta Sans',
  'Space Grotesk',
  'Inter',
  'Poppins',
  'Montserrat',
  'Roboto',
  'Playfair Display',
  'Lora',
  'Georgia',
];

const SIZE_PRESETS = ['15px', '16px', '17px', '18px', '19px', '20px', '22px'];

const LANGUAGES = ['English', 'Hindi', 'Hinglish'];

const CATEGORIES = [
  'Digital Marketing',
  'Web Development',
  'AI Tools',
  'Video Editing',
  'Graphic Design',
  'SEO',
  'Content Creation',
];

const STATUSES = ['draft', 'scheduled', 'published'];

const today = () => new Date().toISOString().slice(0, 10);

const slugify = (value) =>
  (value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

const EMPTY = {
  title: '',
  slug: '',
  short_description: '',
  content: '',
  image_url: '',
  image_alt_text: '',
  category: '',
  tags: [],
  status: 'draft',
  published_at: today(),
  focus_keyword: '',
  meta_title: '',
  meta_description: '',
  canonical_url: '',
  hide_from_google: false,
  author_name: 'Jyoti Yadav',
  reading_time: '',
  language: 'English',
  experience_notes: [],
  target_reader: '',
  facts_to_check: [],
  ai_outline: '',
  ai_full_content: '',
  ai_seo_fields: {},
  custom_fields: [],
  sort_order: 0,
  faqs: [],
  image_source: '',
  facts_checked_box: false,
  excerpt: '',
};

const siteUrl = import.meta.env.VITE_SITE_URL || '/portfolio/index.html';

const postToForm = (post) => ({
  ...EMPTY,
  ...post,
  short_description: post.short_description ?? '',
  content: post.content ?? '',
  image_url: post.image_url ?? '',
  image_alt_text: post.image_alt_text ?? '',
  category: post.category ?? '',
  tags: Array.isArray(post.tags) ? post.tags : [],
  status: post.status ?? 'draft',
  published_at: post.published_at ?? today(),
  focus_keyword: post.focus_keyword ?? '',
  meta_title: post.meta_title ?? '',
  meta_description: post.meta_description ?? '',
  canonical_url: post.canonical_url ?? '',
  hide_from_google: post.hide_from_google ?? false,
  author_name: post.author_name ?? EMPTY.author_name,
  reading_time: post.reading_time ?? '',
  language: post.language ?? EMPTY.language,
  experience_notes: Array.isArray(post.experience_notes) ? post.experience_notes : [],
  target_reader: post.target_reader ?? '',
  facts_to_check: Array.isArray(post.facts_to_check) ? post.facts_to_check : [],
  ai_outline: post.ai_outline ?? '',
  ai_full_content: post.ai_full_content ?? '',
  ai_seo_fields: post.ai_seo_fields ?? {},
  custom_fields: Array.isArray(post.custom_fields) ? post.custom_fields : [],
  sort_order: post.sort_order ?? 0,
  faqs: Array.isArray(post.faqs) ? post.faqs : [],
  image_source: post.image_source ?? '',
  facts_checked_box: post.facts_checked_box ?? false,
  excerpt: post.excerpt ?? '',
});

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const stripHtml = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const wordCount = (html) => stripHtml(html).split(/\s+/).filter(Boolean).length;

const firstLines = (html, lines = 3) => {
  const text = stripHtml(html);
  return text.split(/\.\s+|\n/).slice(0, lines).join('. ');
};

const extractHeadings = (html) => {
  const matches = [];
  const re = /<h([1-6])[^>]*>(.*?)<\/h\1>/gi;
  let m;
  while ((m = re.exec(html))) matches.push({ level: parseInt(m[1]), text: stripHtml(m[2]) });
  return matches;
};

const allFactsChecked = (facts) => facts.length > 0 && facts.every((f) => f.checked);

const seoScore = (form, allSlugs = []) => {
  const kw = (form.focus_keyword || '').toLowerCase().trim();
  const content = form.content || '';
  const headings = extractHeadings(content);
  const h2s = headings.filter((h) => h.level === 2);
  const h1s = headings.filter((h) => h.level === 1);

  const internalLinks = (content.match(/<a[^>]+href="([^"]*)"[^>]*>/gi) || []).filter(
    (tag) => tag.includes('/blog/') || tag.includes('href="/') || tag.includes("href='/'")
  );

  const imagesWithoutAlt = (content.match(/<img[^>]+>/gi) || []).filter(
    (tag) => !/alt\s*=/i.test(tag)
  );

  let headingOrderOk = true;
  let prevLevel = 0;
  for (const h of headings) {
    if (h.level > prevLevel + 1) headingOrderOk = false;
    prevLevel = h.level;
  }

  const kwInTitle = kw && (form.title || '').toLowerCase().includes(kw);
  const kwInSlug = kw && form.slug.toLowerCase().includes(kw);
  const kwInFirstLines = kw && firstLines(content, 3).toLowerCase().includes(kw);
  const kwInH2 = kw && h2s.some((h) => h.text.toLowerCase().includes(kw));
  const kwInMeta = kw && (form.meta_description || '').toLowerCase().includes(kw);

  const slugOk = form.slug && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug) && form.slug.length <= 60;
  const slugUnique = !allSlugs.includes(form.slug);

  const notesCount = form.experience_notes.filter((n) => n.trim()).length;
  const faqCount = Array.isArray(form.faqs) ? form.faqs.length : 0;

  return [
    { id: 'focus_keyword_placement', label: 'Focus keyword in title, slug, first lines, H2 & meta description', fix: 'Add focus keyword to title, slug, first 2-3 lines, one H2, and meta description', pass: kw && kwInTitle && kwInSlug && kwInFirstLines && kwInH2 && kwInMeta },
    { id: 'meta_title', label: 'Meta Title ≤ 60 characters', fix: 'Keep meta title under 60 characters', pass: !!form.meta_title && form.meta_title.length <= 60 },
    { id: 'meta_description', label: 'Meta Description 140–160 characters', fix: 'Write meta description between 140-160 characters', pass: !!form.meta_description && form.meta_description.length >= 140 && form.meta_description.length <= 160 },
    { id: 'slug', label: 'Slug: short, lowercase, hyphens only, unique', fix: 'Use lowercase slug with hyphens only, make it unique', pass: slugOk && slugUnique },
    { id: 'content_length', label: 'Content 800+ words', fix: `Add ${Math.max(0, 800 - wordCount(content))} more words`, pass: wordCount(content) >= 800 },
    { id: 'headings', label: 'Only one H1; headings in H2 → H3 order', fix: 'Use exactly one H1 and keep heading order H2→H3', pass: h1s.length === 1 && headingOrderOk },
    { id: 'images', label: 'Cover image + all images have alt text', fix: 'Add cover image and alt text to all images', pass: !!form.image_url && imagesWithoutAlt.length === 0 },
    { id: 'internal_links', label: '2–3 internal links', fix: `Add ${Math.max(0, 2 - internalLinks.length)} more internal links`, pass: internalLinks.length >= 2 && internalLinks.length <= 3 },
    { id: 'faqs', label: '3–5 FAQs', fix: `Add ${Math.max(0, 3 - faqCount)} more FAQs`, pass: faqCount >= 3 && faqCount <= 5 },
    { id: 'experience_notes', label: 'Experience notes filled (3+)', fix: `Add ${Math.max(0, 3 - notesCount)} more experience notes`, pass: notesCount >= 3 },
    { id: 'facts_checked', label: 'All "Facts to Check" items checked', fix: 'Check every fact in the Facts to Check panel', pass: allFactsChecked(form.facts_to_check) },
    { id: 'canonical', label: 'Canonical URL set', fix: 'Canonical URL auto-fills from slug', pass: !!form.canonical_url && /^https?:\/\//.test(form.canonical_url) },
    { id: 'image_source', label: 'Image source: mine or free site (Unsplash/Pexels/Pixabay)', fix: 'Select image source (your own or free stock site)', pass: ['mine', 'unsplash', 'pexels', 'pixabay'].includes(form.image_source) },
    { id: 'facts_checked_box', label: '"Facts Checked" box ticked', fix: 'Tick the "Facts Checked" confirmation box', pass: form.facts_checked_box === true },
  ];
};

export default function BlogManager() {
  const confirmDelete = useDeleteGuard();
  const [posts, setPosts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [slugLocked, setSlugLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [aiLoading, setAiLoading] = useState({ outline: false, content: false, seo: false, titles: false });
  const [titleOptions, setTitleOptions] = useState([]);
  const [checkResults, setCheckResults] = useState(null);
  const [autoPublishEnabled, setAutoPublishEnabled] = useState(false);
  const [autoPublishLoading, setAutoPublishLoading] = useState(false);
  const [pausedUntil, setPausedUntil] = useState<string | null>(null);
  const [pauseLoading, setPauseLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from('blogs')
      .select('*')
      .order('published_at', { ascending: false })
      .order('created_at', { ascending: false });
    if (loadError) setError(loadError.message);
    else setPosts(data || []);
    setLoading(false);
  };

  const loadAutoPublishSettings = async () => {
    const { data } = await supabase
      .from('site_content')
      .select('value')
      .eq('key', 'blog_automation')
      .single();
    if (data?.value) {
      setAutoPublishEnabled(data.value.auto_publish_enabled ?? false);
      setPausedUntil(data.value.paused_until ?? null);
    }
  };

  const loadNotifications = async () => {
    setNotificationsLoading(true);
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    setNotifications(data || []);
    setNotificationsLoading(false);
  };

  useEffect(() => {
    load();
    loadAutoPublishSettings();
    loadNotifications();
  }, []);

  useEffect(() => {
    const wc = wordCount(form.content || '');
    const rt = wc > 0 ? `${Math.ceil(wc / 200)} min read` : '';
    if (rt && form.reading_time !== rt) {
      setForm((current) => ({ ...current, reading_time: rt }));
    }
  }, [form.content]);

  const update = (field, value) => {
    if (field === 'slug') {
      setSlugLocked(true);
      const slug = value.trim();
      setForm((current) => ({
        ...current,
        slug,
        canonical_url: slug ? `${siteUrl}/blog/${slug}` : '',
      }));
      return;
    }
    if (field === 'title') {
      setForm((current) => ({
        ...current,
        title: value,
        ...(slugLocked || current.id ? {} : { slug: slugify(value) }),
      }));
      return;
    }
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateTag = (index, value) => {
    setForm((current) => {
      const tags = [...current.tags];
      tags[index] = value.toLowerCase().trim();
      return { ...current, tags };
    });
  };

  const addTag = () => {
    setForm((current) => ({ ...current, tags: [...current.tags, ''] }));
  };

  const removeTag = (index) => {
    setForm((current) => ({ ...current, tags: current.tags.filter((_, i) => i !== index) }));
  };

  const updateExperienceNote = (index, value) => {
    setForm((current) => {
      const notes = [...current.experience_notes];
      notes[index] = value.trim();
      return { ...current, experience_notes: notes };
    });
  };

  const addExperienceNote = () => {
    setForm((current) => ({ ...current, experience_notes: [...current.experience_notes, ''] }));
  };

  const removeExperienceNote = (index) => {
    setForm((current) => ({ ...current, experience_notes: current.experience_notes.filter((_, i) => i !== index) }));
  };

  const updateFact = (index, field, value) => {
    setForm((current) => {
      const facts = [...current.facts_to_check];
      facts[index] = { ...facts[index], [field]: value };
      return { ...current, facts_to_check: facts };
    });
  };

  const toggleFact = (index) => {
    setForm((current) => {
      const facts = [...current.facts_to_check];
      facts[index] = { ...facts[index], checked: !facts[index].checked };
      return { ...current, facts_to_check: facts };
    });
  };

  const addFact = () => {
    setForm((current) => ({ ...current, facts_to_check: [...current.facts_to_check, { text: '', checked: false }] }));
  };

  const removeFact = (index) => {
    setForm((current) => ({ ...current, facts_to_check: current.facts_to_check.filter((_, i) => i !== index) }));
  };

  const addFaq = () => {
    setForm((current) => ({ ...current, faqs: [...current.faqs, { question: '', answer: '' }] }));
  };

  const updateFaq = (index, field, value) => {
    setForm((current) => {
      const faqs = [...current.faqs];
      faqs[index] = { ...faqs[index], [field]: value.trim() };
      return { ...current, faqs };
    });
  };

  const removeFaq = (index) => {
    setForm((current) => ({
      ...current,
      faqs: current.faqs.filter((_, i) => i !== index),
    }));
  };

  const addCustomField = () => {
    setForm((current) => ({
      ...current,
      custom_fields: [...current.custom_fields, { label: '', value: '' }],
    }));
  };

  const updateCustomField = (index, field, value) => {
    setForm((current) => {
      const custom_fields = [...current.custom_fields];
      custom_fields[index] = { ...custom_fields[index], [field]: value };
      return { ...current, custom_fields };
    });
  };

  const removeCustomField = async (index) => {
    const confirmed = await confirmDelete({
      title: 'Remove custom field',
      description: 'Enter your admin password to remove this field from the blog form.',
      confirmLabel: 'Remove',
    });
    if (!confirmed) return;
    setForm((current) => ({
      ...current,
      custom_fields: current.custom_fields.filter((_, i) => i !== index),
    }));
  };

  const resetForm = () => {
    setForm({ ...EMPTY, published_at: today() });
    setSlugLocked(false);
    setError('');
    setTitleOptions([]);
    setAiLoading({ outline: false, content: false, seo: false, titles: false });
  };

  const startEdit = (post) => {
    const formData = postToForm(post);
    if (!formData.canonical_url && formData.slug) {
      formData.canonical_url = `${siteUrl}/blog/${formData.slug}`;
    }
    setForm(formData);
    setSlugLocked(true);
    setError('');
    setTitleOptions([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const title = form.title.trim();
    const slug = slugify(form.slug || form.title);
    if (!title) {
      setToast({ kind: 'error', message: 'Blog title is required.' });
      return;
    }
    if (!slug) {
      setToast({ kind: 'error', message: 'Slug is required.' });
      return;
    }

    const wc = wordCount(form.content || '');
    const readingTime = wc > 0 ? `${Math.ceil(wc / 200)} min read` : '';
    const now = today();
    const isPublish = form.status === 'published';

    if (isPublish && !allFactsChecked(form.facts_to_check)) {
      setToast({ kind: 'error', message: 'Check all facts in "Facts to Check" before publishing.' });
      return;
    }
    if (!form.image_alt_text && form.image_url) {
      setToast({ kind: 'error', message: 'Alt text is required for the cover image.' });
      return;
    }

    const payload = {
      title,
      slug,
      short_description: form.short_description.trim(),
      content: form.content,
      image_url: form.image_url.trim() || null,
      image_alt_text: form.image_alt_text.trim() || null,
      category: form.category.trim(),
      tags: form.tags.filter((t) => t.trim()).map((t) => t.toLowerCase().trim()),
      status: form.status,
      published_at: form.published_at || now,
      updated_at: form.id && isPublish ? now : form.updated_at || now,
      focus_keyword: form.focus_keyword.trim(),
      meta_title: form.meta_title.trim(),
      meta_description: form.meta_description.trim(),
      canonical_url: form.canonical_url.trim() || `${siteUrl}/blog/${slug}`,
      hide_from_google: form.hide_from_google,
      author_name: form.author_name.trim() || EMPTY.author_name,
      reading_time: form.reading_time.trim() || readingTime,
      language: form.language || 'English',
      experience_notes: form.experience_notes.filter((n) => n.trim()),
      target_reader: form.target_reader.trim(),
      facts_to_check: form.facts_to_check.filter((f) => f.text.trim()),
      ai_outline: form.ai_outline,
      ai_full_content: form.ai_full_content,
      ai_seo_fields: form.ai_seo_fields,
      custom_fields: form.custom_fields
        .map((field) => ({ label: field.label.trim(), value: field.value.trim() }))
        .filter((field) => field.label || field.value),
      sort_order: Number(form.sort_order) || 0,
      faqs: form.faqs.filter((f) => f.question.trim() && f.answer.trim()),
      image_source: form.image_source,
      facts_checked_box: form.facts_checked_box,
      excerpt: form.excerpt.trim(),
    };

    setSaving(true);
    const { error: saveError } = form.id
      ? await supabase.from('blogs').update(payload).eq('id', form.id)
      : await supabase.from('blogs').insert([payload]);
    setSaving(false);

    if (saveError) {
      const message =
        saveError.code === '23505'
          ? 'That slug is already used by another blog. Choose a different slug.'
          : saveError.message;
      setToast({ kind: 'error', message });
      return;
    }

    setToast({
      kind: 'success',
      message: form.id ? 'Blog post updated.' : 'Blog post added.',
    });
    resetForm();
    load();
  };

  const handleDelete = async (post) => {
    const confirmed = await confirmDelete({
      title: 'Delete blog post',
      description: `Delete "${post.title}"? This cannot be undone. Enter your admin password to confirm.`,
    });
    if (!confirmed) return;

    const { error: deleteError } = await supabase.from('blogs').delete().eq('id', post.id);
    if (deleteError) {
      setToast({ kind: 'error', message: deleteError.message });
      return;
    }
    if (form.id === post.id) resetForm();
    setToast({ kind: 'success', message: 'Blog post deleted.' });
    load();
  };

  const toggleStatus = async (post) => {
    const next = STATUSES[(STATUSES.indexOf(post.status) + 1) % STATUSES.length];
    const { error: updateError } = await supabase
      .from('blogs')
      .update({ status: next })
      .eq('id', post.id);
    if (updateError) {
      setToast({ kind: 'error', message: updateError.message });
      return;
    }
    if (form.id === post.id) setForm((current) => ({ ...current, status: next }));
    setToast({ kind: 'success', message: `Blog post moved to ${next}.` });
    load();
  };

  const toggleAutoPublish = async () => {
    setAutoPublishLoading(true);
    try {
      const newValue = !autoPublishEnabled;
      const { error } = await supabase
        .from('site_content')
        .update({ value: { auto_publish_enabled: newValue, paused_until: pausedUntil } })
        .eq('key', 'blog_automation');
      if (error) throw error;
      setAutoPublishEnabled(newValue);
      setToast({ kind: 'success', message: `Auto-publish ${newValue ? 'enabled' : 'disabled'}.` });
      loadNotifications();
    } catch (err) {
      setToast({ kind: 'error', message: err instanceof Error ? err.message : 'Failed to toggle auto-publish.' });
    } finally {
      setAutoPublishLoading(false);
    }
  };

  const pauseAllScheduled = async () => {
    setPauseLoading(true);
    try {
      const until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 1 week
      const { error } = await supabase
        .from('site_content')
        .update({ value: { auto_publish_enabled: autoPublishEnabled, paused_until: until } })
        .eq('key', 'blog_automation');
      if (error) throw error;
      setPausedUntil(until);
      setToast({ kind: 'success', message: 'Auto-publish paused for 1 week.' });
      loadNotifications();
    } catch (err) {
      setToast({ kind: 'error', message: err instanceof Error ? err.message : 'Failed to pause.' });
    } finally {
      setPauseLoading(false);
    }
  };

  const resumeAutoPublish = async () => {
    setPauseLoading(true);
    try {
      const { error } = await supabase
        .from('site_content')
        .update({ value: { auto_publish_enabled: autoPublishEnabled, paused_until: null } })
        .eq('key', 'blog_automation');
      if (error) throw error;
      setPausedUntil(null);
      setToast({ kind: 'success', message: 'Auto-publish resumed.' });
      loadNotifications();
    } catch (err) {
      setToast({ kind: 'error', message: err instanceof Error ? err.message : 'Failed to resume.' });
    } finally {
      setPauseLoading(false);
    }
  };

  const markNotificationRead = async (id) => {
    await supabase.from('notifications').update({ read: true }).eq('id', id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = async () => {
    await supabase.from('notifications').update({ read: true }).neq('read', true);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const triggerAutoBlogNow = async () => {
    setToast({ kind: 'info', message: 'Triggering auto-blog...' });
    try {
      const { data, error } = await supabase.functions.invoke('auto-blog-scheduler', {
        body: { action: 'run_once' },
      });
      if (error) throw error;
      setToast({ kind: 'success', message: data?.message || 'Auto-blog triggered.' });
      load();
      loadNotifications();
    } catch (err) {
      setToast({ kind: 'error', message: err instanceof Error ? err.message : 'Failed to trigger auto-blog.' });
    }
  };

  // AI Blog Agent — calls Supabase Edge Function (API key stays server-side)
  const aiInvoke = async (action, payload) => {
    const { data, error } = await supabase.functions.invoke('ai-blog-agent', {
      body: { action, ...payload },
    });
    if (error) {
      let message = error.message || 'AI function error';
      try {
        const body = await error.context?.json();
        if (body?.error) message = body.error;
      } catch (_) {
        // Keep the default error message.
      }
      throw new Error(message);
    }
    return data;
  };

  const generateOutline = async () => {
    if (!form.focus_keyword.trim()) {
      setToast({ kind: 'error', message: 'Pehle focus keyword bharo.' });
      return;
    }
    if (!form.title.trim()) {
      setToast({ kind: 'error', message: 'Enter a title first.' });
      return;
    }
    setAiLoading((p) => ({ ...p, outline: true }));
    try {
      const result = await aiInvoke('generate_outline', {
        title: form.title,
        category: form.category,
        language: form.language,
        focus_keyword: form.focus_keyword,
        experience_notes: form.experience_notes,
        target_reader: form.target_reader,
      });
      setForm((current) => ({
        ...current,
        ai_outline: result.content || '',
      }));
      setToast({ kind: 'success', message: 'Outline generated. Review and edit as needed.' });
    } catch (err) {
      setToast({ kind: 'error', message: err.message || 'Outline generation failed.' });
    } finally {
      setAiLoading((p) => ({ ...p, outline: false }));
    }
  };

  const writeFullBlog = async () => {
    if (!form.focus_keyword.trim()) {
      setToast({ kind: 'error', message: 'Pehle focus keyword bharo.' });
      return;
    }
    if (!form.ai_outline) {
      setToast({ kind: 'error', message: 'Generate and approve an outline first.' });
      return;
    }
    setAiLoading((p) => ({ ...p, content: true }));
    try {
      const result = await aiInvoke('write_full_blog', {
        title: form.title,
        outline: form.ai_outline,
        category: form.category,
        language: form.language,
        focus_keyword: form.focus_keyword,
        experience_notes: form.experience_notes,
        target_reader: form.target_reader,
      });
      let parsed = {};
      try {
        parsed = JSON.parse(result.content || '{}');
      } catch (_) {
        parsed = {};
      }
      setForm((current) => ({
        ...current,
        content: parsed.content_html || '',
        facts_to_check: Array.isArray(parsed.facts_to_check) ? parsed.facts_to_check : [],
        status: 'draft', // AI output always saved as Draft
      }));
      setToast({ kind: 'success', message: 'Full blog written as Draft. Review before publishing.' });
    } catch (err) {
      setToast({ kind: 'error', message: err.message || 'Blog writing failed.' });
    } finally {
      setAiLoading((p) => ({ ...p, content: false }));
    }
  };

  const fillSeoFields = async () => {
    if (!form.focus_keyword.trim()) {
      setToast({ kind: 'error', message: 'Pehle focus keyword bharo.' });
      return;
    }
    if (!form.title.trim()) {
      setToast({ kind: 'error', message: 'Enter a title first.' });
      return;
    }
    setAiLoading((p) => ({ ...p, seo: true }));
    try {
      const result = await aiInvoke('fill_seo_fields', {
        title: form.title,
        short_description: form.short_description,
        content: form.content || form.ai_full_content,
        category: form.category,
        focus_keyword: form.focus_keyword,
        experience_notes: form.experience_notes,
        target_reader: form.target_reader,
      });
      let parsed = {};
      try {
        parsed = JSON.parse(result.content || '{}');
      } catch (_) {
        parsed = {};
      }
      setForm((current) => ({
        ...current,
        meta_title: parsed.meta_title || current.meta_title,
        meta_description: parsed.meta_description || current.meta_description,
        slug: parsed.slug || current.slug,
        excerpt: parsed.excerpt || current.excerpt,
        image_alt_text: parsed.image_alt_text || current.image_alt_text,
        tags: Array.isArray(parsed.tags) ? parsed.tags.filter((t) => t) : current.tags,
        faqs: Array.isArray(parsed.faqs) ? parsed.faqs : current.faqs,
        focus_keyword: parsed.focus_keyword || current.focus_keyword,
        ai_seo_fields: parsed,
      }));
      setToast({ kind: 'success', message: 'SEO fields filled. Review and adjust.' });
    } catch (err) {
      setToast({ kind: 'error', message: err.message || 'SEO fill failed.' });
    } finally {
      setAiLoading((p) => ({ ...p, seo: false }));
    }
  };

  const generateTitleOptions = async () => {
    if (!form.title.trim()) {
      setToast({ kind: 'error', message: 'Enter a title first.' });
      return;
    }
    setAiLoading((p) => ({ ...p, titles: true }));
    try {
      const result = await aiInvoke('generate_titles', {
        title: form.title,
        category: form.category,
        focus_keyword: form.focus_keyword,
        experience_notes: form.experience_notes,
        target_reader: form.target_reader,
      });
      let opts = [];
      try {
        opts = JSON.parse(result.content || '[]');
        if (!Array.isArray(opts)) opts = [];
      } catch (_) {
        opts = [result.content].filter(Boolean);
      }
      setTitleOptions(opts.slice(0, 3));
      setToast({ kind: 'success', message: 'Pick a title you like.' });
    } catch (err) {
      setToast({ kind: 'error', message: err.message || 'Title generation failed.' });
    } finally {
      setAiLoading((p) => ({ ...p, titles: false }));
    }
  };

  const checkMyBlog = async () => {
    if (!form.focus_keyword.trim()) {
      setToast({ kind: 'error', message: 'Pehle focus keyword bharo.' });
      return;
    }
    if (!form.content && !form.ai_full_content) {
      setToast({ kind: 'error', message: 'Add content first.' });
      return;
    }
    setAiLoading((p) => ({ ...p, content: true }));
    try {
      const result = await aiInvoke('check_blog', {
        title: form.title,
        content: form.content || form.ai_full_content,
        focus_keyword: form.focus_keyword,
        experience_notes: form.experience_notes,
        target_reader: form.target_reader,
      });
      let parsed = {};
      try {
        parsed = JSON.parse(result.content || '{}');
      } catch (_) {
        parsed = {};
      }
      const facts = (parsed.fact_check_items || []).map((f) => ({
        text: f.text || '',
        checked: false,
      }));
      setForm((current) => ({
        ...current,
        facts_to_check: facts.length > 0 ? facts : current.facts_to_check,
      }));
      setCheckResults({
        seo_issues: Array.isArray(parsed.seo_issues) ? parsed.seo_issues : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
        readability_score: parsed.readability_score || 0,
      });
      setToast({ kind: 'success', message: 'Check poora hua. Neeche result dekho.' });
    } catch (err) {
      setToast({ kind: 'error', message: err.message || 'Blog check failed.' });
    } finally {
      setAiLoading((p) => ({ ...p, content: false }));
    }
  };

  const pickTitle = (title) => {
    setForm((current) => ({ ...current, title }));
    setTitleOptions([]);
    if (!slugLocked) setForm((current) => ({ ...current, slug: slugify(title) }));
  };

  const stats = useMemo(
    () => ({
      total: posts.length,
      published: posts.filter((post) => post.status === 'published').length,
      scheduled: posts.filter((post) => post.status === 'scheduled').length,
      drafts: posts.filter((post) => post.status === 'draft').length,
    }),
    [posts]
  );

  const allSlugs = posts.map((p) => p.slug).filter(Boolean);
  const score = seoScore(form, allSlugs);
  const allPass = score.every((c) => c.pass);
  const factsFullyChecked = allFactsChecked(form.facts_to_check);
  const factsUncheckedCount = form.facts_to_check.filter((f) => !f.checked).length;
  const anyAiLoading = aiLoading.outline || aiLoading.content || aiLoading.seo || aiLoading.titles;

  if (loading) return <p className="text-sm text-[#25243A]/50">Loading blog posts...</p>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-3xl sm:text-4xl font-bold grad tracking-tight mb-2">Blog Manager</h2>
          <p className="text-sm text-[#25243A]/60">
            Write posts, upload covers, run the AI Blog Agent, and control what appears on the public blog.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatPill label="Posts" value={stats.total} />
          <StatPill label="Published" value={stats.published} />
          <StatPill label="Scheduled" value={stats.scheduled} />
          <StatPill label="Drafts" value={stats.drafts} />
        </div>
      </div>

      {/* Auto-publish Controls */}
      <div className="glass rounded-2xl p-5 border border-[#B69CFF]/30 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <Zap className="text-[#8B5CF6]" size={20} />
              <span className="text-sm font-semibold text-[#25243A]">Auto-publish</span>
            </div>
            <button
              type="button"
              onClick={toggleAutoPublish}
              disabled={autoPublishLoading}
              className={`relative w-14 h-7 rounded-full transition-all ${
                autoPublishEnabled ? 'bg-[#8B5CF6]' : 'bg-[#F8F7FF] border border-[#B69CFF]/40'
              } disabled:opacity-50`}
              aria-label={autoPublishEnabled ? 'Disable auto-publish' : 'Enable auto-publish'}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-md transition-all ${
                  autoPublishEnabled ? 'translate-x-7' : ''
                }`}
              >
                {autoPublishEnabled ? <Check className="w-4 h-4 text-[#8B5CF6]" /> : <X className="w-4 h-4 text-[#B69CFF]" />}
              </span>
            </button>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              autoPublishEnabled ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
            }`}>
              {autoPublishEnabled ? 'ON' : 'OFF'}
            </span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {pausedUntil ? (
              <>
                <span className="text-xs text-[#25243A]/60 bg-amber-50 px-3 py-1 rounded-full">
                  Paused until {new Date(pausedUntil).toLocaleDateString('en-IN')}
                </span>
                <button
                  type="button"
                  onClick={resumeAutoPublish}
                  disabled={pauseLoading}
                  className="rounded-xl border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100 transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  <PlayCircle size={12} /> Resume
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={pauseAllScheduled}
                disabled={pauseLoading || !autoPublishEnabled}
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition disabled:opacity-50 flex items-center gap-1.5"
              >
                <PauseCircle size={12} /> Pause for 1 week
              </button>
            )}
            <button
              type="button"
              onClick={triggerAutoBlogNow}
              disabled={aiLoading.outline || aiLoading.content || aiLoading.seo || aiLoading.titles}
              className="rounded-xl border border-[#8B5CF6] bg-[#F3EDFF] px-3 py-1.5 text-xs font-semibold text-[#8B5CF6] hover:bg-[#E9DDFF] transition disabled:opacity-50 flex items-center gap-1.5"
            >
              <RefreshCw size={12} className={(aiLoading.outline || aiLoading.content || aiLoading.seo || aiLoading.titles) ? 'animate-spin' : ''} />
              Trigger Now
            </button>
          </div>
        </div>
        <p className="text-xs text-[#25243A]/50">
          ON: Auto-blog runs weekly via cron → Scheduled (48h delay) → Auto-publish if all 14 SEO checks pass.
          OFF: All auto-blogs go to Draft. "Pause" stops cron for 1 week. "Trigger Now" runs once manually.
        </p>
      </div>

      {/* Notifications Bell */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowNotifications(!showNotifications)}
          className="relative p-2 rounded-xl bg-white/80 border border-[#B69CFF]/30 hover:bg-[#F3EDFF] transition"
          aria-label="Notifications"
        >
          <Bell size={20} className="text-[#25243A]/70" />
          {notifications.some((n) => !n.read) && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">
              {notifications.filter((n) => !n.read).length > 9 ? '9+' : notifications.filter((n) => !n.read).length}
            </span>
          )}
        </button>
        {showNotifications && (
          <div className="absolute right-0 top-full mt-2 w-96 glass rounded-2xl border border-[#B69CFF]/30 shadow-lg p-4 z-50">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-[#25243A]">Notifications</h4>
              {notifications.some((n) => !n.read) && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="text-xs text-[#8B5CF6] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            {notificationsLoading ? (
              <p className="text-sm text-[#25243A]/50 text-center py-4">Loading...</p>
            ) : notifications.length === 0 ? (
              <p className="text-sm text-[#25243A]/50 text-center py-4">No notifications yet</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-xl text-sm ${!n.read ? 'bg-[#F3EDFF] border border-[#B69CFF]/30' : 'bg-white/60'}`}
                    onClick={() => !n.read && markNotificationRead(n.id)}
                  >
                    <p className="text-[#25243A]/80">{n.message}</p>
                    <p className="text-xs text-[#25243A]/40 mt-1">
                      {new Date(n.created_at).toLocaleString('en-IN')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <Toast toast={toast} onRemove={() => setToast(null)} />
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm shadow-sm">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="glass rounded-3xl p-8 sm:p-12 border border-[#B69CFF]/30 shadow-sm relative overflow-hidden space-y-7"
      >
        <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full blur-2xl bg-[#8B5CF6]/15" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#8B5CF6]">
            {form.id ? 'Edit blog post' : 'Add a blog post'}
          </h3>
          {form.id && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-[#25243A]/60 hover:text-[#8B5CF6] transition"
            >
              Cancel edit
            </button>
          )}
        </div>

        {/* Title + AI title options */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Field
            label="Title"
            required
            value={form.title}
            onChange={(value) => update('title', value)}
          />
          {titleOptions.length > 0 && (
            <div className="flex flex-col gap-2">
              <label className="block">
                <span className="block text-sm font-medium text-[#25243A]/60 mb-2">AI Title Options</span>
                <div className="flex gap-2">
                  {titleOptions.map((opt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => pickTitle(opt)}
                      disabled={aiLoading.titles}
                      className="flex-1 rounded-xl border border-[#B69CFF]/40 px-3 py-2 text-xs font-semibold text-left bg-white/80 hover:bg-[#F3EDFF] transition"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </label>
              <button
                type="button"
                onClick={generateTitleOptions}
                disabled={aiLoading.titles || !form.title.trim()}
                className="mt-2 rounded-xl border border-[#B69CFF]/40 px-4 py-2 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50 flex items-center gap-2"
              >
                <RefreshCw size={14} className={aiLoading.titles ? 'animate-spin' : ''} />
                {aiLoading.titles ? 'Generating...' : 'Generate 3 title options'}
              </button>
            </div>
          )}
        </div>

        {/* Slug */}
        <div className="relative z-10 block">
          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2 flex items-center gap-2">
              Slug
              <span className="text-[#8B5CF6]">*</span>
              {slugLocked && <span className="text-xs text-[#8B5CF6]/70">(locked after publish)</span>}
            </span>
            <div className="flex gap-2">
              <input
                value={form.slug}
                onChange={(event) => update('slug', event.target.value)}
                placeholder="my-blog-post"
                disabled={slugLocked && form.status === 'published'}
                className={`w-full px-4 py-3 border rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all ${
                  slugLocked && form.status === 'published' ? 'border-[#B69CFF]/20 bg-[#F8F7FF]/50' : 'border-[#B69CFF]/40'
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  setSlugLocked(true);
                  setForm((current) => ({ ...current, slug: slugify(current.title) }));
                }}
                disabled={slugLocked && form.status === 'published'}
                className="shrink-0 rounded-2xl border border-[#B69CFF]/40 px-3 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50"
              >
                Generate
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#25243A]/45">Public URL: /blog/{form.slug || 'your-slug'}</p>
          </label>
        </div>

        {/* Category, Tags, Status, Language */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-4 gap-6">
          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Category</span>
            <select
              value={form.category}
              onChange={(event) => update('category', event.target.value)}
              className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
            >
              <option value="">Select category</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <div className="block">
            <label className="block">
              <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Tags (3-6, lowercase)</span>
              <div className="flex flex-wrap gap-2">
                {form.tags.map((tag, index) => (
                  <div key={index} className="flex items-center gap-2 bg-white/60 rounded-xl px-3 py-2 border border-[#B69CFF]/30">
                    <input
                      value={tag}
                      onChange={(event) => updateTag(index, event.target.value)}
                      placeholder="tag"
                      className="flex-1 text-xs bg-transparent border-none outline-none focus:ring-0"
                    />
                    <button
                      type="button"
                      onClick={() => removeTag(index)}
                      className="text-[#25243A]/40 hover:text-red-600 p-1"
                      aria-label="Remove tag"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                {form.tags.length < 6 && (
                  <button
                    type="button"
                    onClick={addTag}
                    className="rounded-xl border border-[#B69CFF]/40 px-3 py-2 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition"
                  >
                    +
                  </button>
                )}
              </div>
              {form.tags.length > 0 && form.tags.length < 3 && (
                <p className="mt-1 text-xs text-red-600">Add at least 3 tags.</p>
              )}
              {form.tags.some((t) => t !== t.toLowerCase()) && (
                <p className="mt-1 text-xs text-red-600">Use lowercase only.</p>
              )}
            </label>
          </div>

          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Status</span>
            <select
              value={form.status}
              onChange={(event) => update('status', event.target.value)}
              className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Language</span>
            <select
              value={form.language}
              onChange={(event) => update('language', event.target.value)}
              className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Short description + Content */}
        <div className="relative z-10 block">
          <Field
            label="Short description"
            textarea
            rows={3}
            value={form.short_description}
            onChange={(value) => update('short_description', value)}
            placeholder="A short summary shown on the blog cards and at the top of the post."
          />
        </div>

        <div className="relative z-10 block">
          <Field
            label="Full content"
            textarea
            rows={16}
            value={form.content}
            onChange={(value) => update('content', value)}
            placeholder={'Write your article here...\n\n## Add a heading\n\n- A bullet point\n\n**Bold text** works too.'}
          />
          <p className="mt-1.5 text-xs text-[#25243A]/45">
            Supports simple formatting: ## headings, - bullets, 1. numbered lists, **bold**, *italic* and `code`.
          </p>
        </div>

        {/* Image upload + paste link */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
          <ImageUpload
            label="Upload cover image (JPG/PNG/WEBP, <300 KB)"
            bucket="blog-images"
            value={form.image_url}
            onChange={(value) => update('image_url', value || '')}
            accept="image/jpeg,image/png,image/webp"
          />
          <Field
            label="Alt text (required for image)"
            value={form.image_alt_text}
            onChange={(value) => update('image_alt_text', value)}
            placeholder="Describe the image for accessibility"
          />
        </div>

        {/* Image source */}
        <div className="relative z-10 block">
          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Image source</span>
            <div className="flex gap-3">
              {['mine', 'unsplash', 'pexels', 'pixabay'].map((source) => (
                <label key={source} className="flex items-center gap-2 cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold bg-white/60 transition-all">
                  <input
                    type="radio"
                    value={source}
                    checked={form.image_source === source}
                    onChange={(event) => update('image_source', event.target.value)}
                    className="w-4 h-4 text-[#8B5CF6] border-[#8B5CF6] bg-white"
                  />
                  {source === 'mine' ? 'My own image' : source.charAt(0).toUpperCase() + source.slice(1)}
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-[#25243A]/45">Tick whether the cover image is yours or from a free stock site.</p>
          </label>
        </div>

        {/* SEO fields */}
        <div className="relative z-10 rounded-2xl border border-[#B69CFF]/30 bg-white/60 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <HelpCircle size={16} className="text-[#8B5CF6]" />
            <h4 className="text-sm font-bold text-[#25243A]">SEO</h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="block">
              <label className="block">
                <span className="block text-sm font-medium text-[#25243A]/60 mb-2 flex items-center gap-2">
                  Meta Title
                  <span className="text-[#8B5CF6] text-xs">({form.meta_title.length}/60)</span>
                </span>
                <input
                  value={form.meta_title}
                  onChange={(event) => update('meta_title', event.target.value)}
                  placeholder="Jyoti Yadav | ..."
                  className={`w-full px-4 py-3 border rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all ${
                    form.meta_title.length > 60 ? 'border-red-500 ring-2 ring-red-500/20' : 'border-[#B69CFF]/40'
                  }`}
                  maxLength="60"
                />
                <p className="mt-1 text-xs text-[#25243A]/50">
                  {form.meta_title.length > 60 ? 'Too long (max 60).' : 'Aim for 50-60 characters.'}
                </p>
              </label>
            </div>
            <div className="block">
              <label className="block">
                <span className="block text-sm font-medium text-[#25243A]/60 mb-2 flex items-center gap-2">
                  Meta Description
                  <span className="text-[#8B5CF6] text-xs">({form.meta_description.length}/160)</span>
                </span>
                <textarea
                  rows={3}
                  value={form.meta_description}
                  onChange={(event) => update('meta_description', event.target.value)}
                  placeholder="A short summary shown in search results."
                  className={`w-full px-4 py-3 border rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all ${
                    form.meta_description.length > 0 &&
                    (form.meta_description.length < 140 || form.meta_description.length > 160)
                      ? 'border-red-500 ring-2 ring-red-500/20'
                      : form.meta_description.length > 0
                      ? 'border-green-500 ring-2 ring-green-500/20'
                      : 'border-[#B69CFF]/40'
                  }`}
                />
                <p className="mt-1 text-xs text-[#25243A]/50">
                  {form.meta_description.length > 0 &&
                  (form.meta_description.length < 140 || form.meta_description.length > 160)
                    ? 'Keep between 140-160 characters.'
                    : form.meta_description.length > 0
                    ? 'Good length.'
                    : 'Aim for 140-160 characters.'}
                </p>
              </label>
            </div>
            <Field
              label="Excerpt"
              value={form.excerpt}
              onChange={(value) => update('excerpt', value)}
              placeholder="Short excerpt shown in search results (max 200 chars)"
              maxLength="200"
            />
            <div className="block">
              <label className="block">
                <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Canonical URL</span>
                <input
                  value={form.canonical_url || (form.slug ? `${siteUrl}/blog/${form.slug}` : '')}
                  readOnly
                  placeholder={form.slug ? '' : 'Slug daalne ke baad ban jayega'}
                  className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-[#F8F7FF]/50 text-[#25243A]/70 outline-none"
                />
                <p className="mt-1 text-xs text-[#25243A]/45">Auto-generated: site/blog/slug. Slug badalte hi update hoga.</p>
              </label>
            </div>
            <div className="flex items-end gap-2">
              <label className="text-sm font-medium text-[#25243A]/60">Hide from Google</label>
              <button
                type="button"
                onClick={() => update('hide_from_google', !form.hide_from_google)}
                className={`relative w-12 h-6 rounded-full ${form.hide_from_google ? 'bg-[#8B5CF6]' : 'bg-[#F8F7FF] border border-[#B69CFF]/40'} transition-all`}
              >
                <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-all ${form.hide_from_google ? 'translate-x-6' : ''}`} />
              </button>
              <p className="mt-1 text-xs text-[#25243A]/45">Adds noindex tag; removes from sitemap.</p>
            </div>
          </div>
        </div>

        {/* AI Blog Agent */}
        <div className="relative z-10 rounded-2xl border border-[#B69CFF]/30 bg-white/60 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Image size={16} className="text-[#8B5CF6]" />
            <h4 className="text-sm font-bold text-[#25243A]">AI Blog Agent</h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={generateOutline}
              disabled={aiLoading.outline || anyAiLoading || !form.title.trim() || !form.focus_keyword.trim()}
              className="rounded-xl border border-[#B69CFF]/40 px-3 py-2 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50 flex items-center gap-2"
            >
              <RefreshCw size={14} className={aiLoading.outline ? 'animate-spin' : ''} />
              {aiLoading.outline ? 'Outline...' : 'Generate Outline'}
            </button>
            <button
              type="button"
              onClick={writeFullBlog}
              disabled={aiLoading.content || anyAiLoading || !form.ai_outline || !form.focus_keyword.trim()}
              className="rounded-xl border border-[#B69CFF]/40 px-3 py-2 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50 flex items-center gap-2"
            >
              <FileText size={14} className={aiLoading.content ? 'animate-spin' : ''} />
              {aiLoading.content ? 'Writing...' : 'Write Full Blog'}
            </button>
            <button
              type="button"
              onClick={fillSeoFields}
              disabled={aiLoading.seo || anyAiLoading || !form.title.trim() || !form.focus_keyword.trim()}
              className="rounded-xl border border-[#B69CFF]/40 px-3 py-2 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50 flex items-center gap-2"
            >
              <RefreshCw size={14} className={aiLoading.seo ? 'animate-spin' : ''} />
              {aiLoading.seo ? 'Filling...' : 'Fill SEO Fields'}
            </button>
            <button
              type="button"
              onClick={checkMyBlog}
              disabled={aiLoading.content || anyAiLoading || (!form.content && !form.ai_full_content) || !form.focus_keyword.trim()}
              className="rounded-xl border border-[#B69CFF]/40 px-3 py-2 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50 flex items-center gap-2"
            >
              <RefreshCw size={14} className={aiLoading.content ? 'animate-spin' : ''} />
              {aiLoading.content ? 'Checking...' : 'Check My Blog'}
            </button>
            <button
              type="button"
              onClick={() => {
                setForm((current) => ({
                  ...current,
                  ai_outline: '',
                  ai_full_content: '',
                  ai_seo_fields: {},
                }));
              }}
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 transition"
            >
              <X size={14} /> Clear AI
            </button>
          </div>
          {form.ai_outline && (
            <div className="bg-[#F3EDFF] rounded-xl p-4 text-xs text-[#25243A]/80">
              <p className="font-semibold mb-2">Outline (AI Draft):</p>
              <p className="whitespace-pre-wrap">{form.ai_outline}</p>
            </div>
          )}
          {form.ai_full_content && (
            <div className="bg-[#F3EDFF] rounded-xl p-4 text-xs text-[#25243A]/80 mt-3">
              <p className="font-semibold mb-2">Full Content (AI Draft):</p>
              <p className="whitespace-pre-wrap">{form.ai_full_content}</p>
            </div>
          )}
          <p className="mt-2 text-xs text-[#25243A]/50">
            AI output is saved as Draft only. Never auto-published. All fields editable.
          </p>
        </div>

        {/* Check My Blog Results */}
        {checkResults && (
          <div className="relative z-10 rounded-2xl border border-[#B69CFF]/30 bg-white/60 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <HelpCircle size={16} className="text-[#8B5CF6]" />
              <h4 className="text-sm font-bold text-[#25243A]">Check My Blog Result</h4>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#25243A]/70">Readability Score</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${checkResults.readability_score >= 7 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  {checkResults.readability_score} / 10
                </span>
              </div>
              {checkResults.seo_issues.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-[#25243A] mb-1">SEO Issues:</p>
                  <ul className="list-disc list-inside text-xs text-[#25243A]/70 space-y-1">
                    {checkResults.seo_issues.map((issue, i) => (
                      <li key={i}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
              {checkResults.suggestions.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-[#25243A] mb-1">Suggestions:</p>
                  <ul className="list-disc list-inside text-xs text-[#25243A]/70 space-y-1">
                    {checkResults.suggestions.map((suggestion, i) => (
                      <li key={i}>{suggestion}</li>
                    ))}
                  </ul>
                </div>
              )}
              {checkResults.seo_issues.length === 0 && checkResults.suggestions.length === 0 && (
                <p className="text-xs text-[#25243A]/50">No SEO issues found.</p>
              )}
            </div>
          </div>
        )}

        {/* Facts to Check panel */}
        <div className="relative z-10 rounded-2xl border border-[#B69CFF]/30 bg-white/60 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-[#8B5CF6]" />
              <h4 className="text-sm font-bold text-[#25243A]">Facts to Check</h4>
            </div>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${factsFullyChecked ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
              {factsFullyChecked ? 'All checked' : `${form.facts_to_check.filter((f) => f.checked).length}/${form.facts_to_check.length} checked`}
            </span>
          </div>
          <div className="space-y-2">
            {form.facts_to_check.map((fact, index) => (
              <div key={index} className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleFact(index)}
                  className={`rounded-full border w-5 h-5 shrink-0 flex items-center justify-center transition-all ${
                    fact.checked ? 'bg-[#8B5CF6] border-[#8B5CF6]' : 'border-[#B69CFF]/40 bg-white'
                  }`}
                  aria-label={fact.checked ? 'Mark as unchecked' : 'Mark as checked'}
                >
                  {fact.checked && <Check size={12} className="text-white" />}
                </button>
                <input
                  value={fact.text}
                  onChange={(event) => updateFact(index, 'text', event.target.value)}
                  placeholder="Fact to verify..."
                  className="flex-1 px-3 py-2 border border-[#B69CFF]/40 rounded-xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeFact(index)}
                  className="text-[#25243A]/40 hover:text-red-600 p-1"
                  aria-label="Remove fact"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            {form.facts_to_check.length === 0 && (
              <p className="text-xs text-[#25243A]/45">Add facts to verify before publishing.</p>
            )}
            <button
              type="button"
              onClick={addFact}
              className="rounded-xl border border-[#B69CFF]/40 px-4 py-2 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition flex items-center gap-2"
            >
              <Plus size={14} /> Add fact
            </button>
          </div>
          {!factsFullyChecked && form.facts_to_check.length > 0 && (
            <p className="mt-1 text-xs text-red-600">
              Publish button stays locked until all facts are checked.
            </p>
          )}
        </div>

        {/* Facts Checked box */}
        <div className="relative z-10 block">
          <label className="flex items-center gap-2 cursor-pointer rounded-xl border px-4 py-3 bg-white/60 transition-all">
            <input
              type="checkbox"
              checked={form.facts_checked_box}
              onChange={(event) => update('facts_checked_box', event.target.checked)}
              className="w-4 h-4 text-[#8B5CF6] border-[#8B5CF6] bg-white"
            />
            <span className="text-sm font-semibold text-[#25243A]">"Facts Checked" box — I verify all facts are accurate</span>
          </label>
          <p className="mt-1 text-xs text-[#25243A]/45">Tick this only after you have personally verified every fact.</p>
        </div>

        {/* SEO Score checklist */}
        <div className="relative z-10 rounded-2xl border border-[#B69CFF]/30 bg-white/60 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Check size={16} className="text-[#8B5CF6]" />
              <h4 className="text-sm font-bold text-[#25243A]">SEO Score</h4>
            </div>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${allPass ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
              {score.filter((c) => c.pass).length}/{score.length} passed
            </span>
          </div>
          <div className="space-y-2">
            {score.map((check) => (
              <div key={check.id} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#25243A]/70">{check.label}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${check.pass ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {check.pass ? '✓ Pass' : '✗ Fix'}
                  </span>
                </div>
                {!check.pass && (
                  <p className="text-xs text-red-600">{check.fix}</p>
                )}
              </div>
            ))}
          </div>
          {!allPass && (
            <p className="mt-2 text-xs text-red-600">
              Publish button stays locked until all 14 SEO checks pass.
            </p>
          )}
        </div>

        {/* Typography */}
        <div className="relative z-10 rounded-2xl border border-[#B69CFF]/30 bg-white/60 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Palette size={16} className="text-[#8B5CF6]" />
            <h4 className="text-sm font-bold text-[#25243A]">Article typography</h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <label className="block">
              <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Font style</span>
              <input
                list="blog-fonts"
                value={form.font_family}
                onChange={(event) => update('font_family', event.target.value)}
                className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
              />
              <datalist id="blog-fonts">
                {FONTS.map((font) => (
                  <option key={font} value={font} />
                ))}
              </datalist>
            </label>
            <label className="block">
              <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Font size</span>
              <input
                list="blog-sizes"
                value={form.font_size}
                onChange={(event) => update('font_size', event.target.value)}
                placeholder="17px"
                className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
              />
              <datalist id="blog-sizes">
                {SIZE_PRESETS.map((size) => (
                  <option key={size} value={size} />
                ))}
              </datalist>
            </label>
            <label className="block">
              <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Text color</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(form.text_color || '') ? form.text_color : EMPTY.text_color}
                  onChange={(event) => update('text_color', event.target.value)}
                  className="h-11 w-14 shrink-0 rounded-xl border border-[#B69CFF]/40 bg-white p-1"
                />
                <input
                  value={form.text_color}
                  onChange={(event) => update('text_color', event.target.value)}
                  placeholder="#25243A"
                  className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
                />
              </div>
            </label>
          </div>
          <p
            className="rounded-xl bg-white/80 px-4 py-3 text-sm"
            style={{
              fontFamily: `"${form.font_family || EMPTY.font_family}", sans-serif`,
              fontSize: /^\d+(\.\d+)?(px|rem|em|%)$/.test(form.font_size || '') ? form.font_size : undefined,
              color: /^#[0-9a-f]{6}$/i.test(form.text_color || '') ? form.text_color : EMPTY.text_color,
            }}
          >
            Preview: this is how your article text will look on the portfolio.
          </p>
        </div>

        {/* Author, dates, SEO meta extras */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Author name</span>
            <input
              value={form.author_name}
              onChange={(event) => update('author_name', event.target.value)}
              placeholder="Jyoti Yadav"
              className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
            />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Reading time</span>
            <input
              value={form.reading_time}
              onChange={(event) => update('reading_time', event.target.value)}
              placeholder="4 min read"
              className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
            />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">
              <Calendar size={13} className="mr-1 inline" /> Publish date
            </span>
            <input
              type="date"
              value={form.published_at}
              onChange={(event) => update('published_at', event.target.value)}
              className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
            />
          </label>
        </div>

        {/* Focus keyword + target reader */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="block">
            <label className="block">
              <span className="block text-sm font-medium text-[#25243A]/60 mb-2 flex items-center gap-2">
                Focus keyword
                <span className="text-[#8B5CF6]">*</span>
              </span>
              <input
                value={form.focus_keyword}
                onChange={(event) => update('focus_keyword', event.target.value)}
                placeholder="e.g. AI tools for developers"
                className={`w-full px-4 py-3 border rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all ${!form.focus_keyword.trim() ? 'border-red-500 ring-2 ring-red-500/20' : 'border-[#B69CFF]/40'}`}
              />
              {!form.focus_keyword.trim() && (
                <p className="mt-1 text-xs text-red-600">Pehle focus keyword bharo.</p>
              )}
            </label>
          </div>
          <Field
            label="Target reader"
            value={form.target_reader}
            onChange={(value) => update('target_reader', value)}
            placeholder="e.g. Beginners in digital marketing"
          />
        </div>

        {/* Experience notes */}
        <div className="relative z-10 block">
          <div className="flex items-center justify-between mb-2">
            <label className="block">
              <span className="block text-sm font-medium text-[#25243A]/60">Experience notes (3-5 points)</span>
            </label>
            <button
              type="button"
              onClick={addExperienceNote}
              disabled={form.experience_notes.length >= 5}
              className="rounded-xl border border-[#B69CFF]/40 px-3 py-1 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50"
            >
              <Plus size={12} /> Add
            </button>
          </div>
          <div className="space-y-2">
            {form.experience_notes.map((note, index) => (
              <div key={index} className="flex gap-2">
                <input
                  value={note}
                  onChange={(event) => updateExperienceNote(index, event.target.value)}
                  placeholder="Point..."
                  className="flex-1 px-3 py-2.5 border border-[#B69CFF]/40 rounded-xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="button"
                  onClick={() => removeExperienceNote(index)}
                  className="text-[#25243A]/40 hover:text-red-600 p-1"
                  aria-label="Remove note"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            {form.experience_notes.length === 0 && (
              <p className="text-xs text-[#25243A]/45">Add 3-5 experience points.</p>
            )}
            {form.experience_notes.length > 0 && form.experience_notes.length < 3 && (
              <p className="mt-1 text-xs text-red-600">Add at least 3 notes.</p>
            )}
          </div>
        </div>

        {/* FAQs */}
        <div className="relative z-10 block">
          <div className="flex items-center justify-between mb-2">
            <label className="block">
              <span className="block text-sm font-medium text-[#25243A]/60">FAQs (3-5)</span>
            </label>
            <button
              type="button"
              onClick={addFaq}
              disabled={form.faqs.length >= 5}
              className="rounded-xl border border-[#B69CFF]/40 px-3 py-1 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50"
            >
              <Plus size={12} /> Add
            </button>
          </div>
          <div className="space-y-2">
            {form.faqs.map((faq, index) => (
              <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  value={faq.question || ''}
                  onChange={(event) => updateFaq(index, 'question', event.target.value)}
                  placeholder="Question..."
                  className="px-4 py-2.5 border border-[#B69CFF]/40 rounded-xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6]"
                />
                <input
                  value={faq.answer || ''}
                  onChange={(event) => updateFaq(index, 'answer', event.target.value)}
                  placeholder="Answer..."
                  className="px-4 py-2.5 border border-[#B69CFF]/40 rounded-xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="button"
                  onClick={() => removeFaq(index)}
                  className="text-[#25243A]/40 hover:text-red-600 p-1"
                  aria-label="Remove FAQ"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            {form.faqs.length === 0 && (
              <p className="text-xs text-[#25243A]/45">Add 3-5 FAQs for better SEO.</p>
            )}
            {form.faqs.length > 0 && (form.faqs.length < 3 || form.faqs.length > 5) && (
              <p className="mt-1 text-xs text-red-600">Keep FAQs between 3 and 5.</p>
            )}
          </div>
        </div>

        {/* Custom fields */}
        <div className="relative z-10 rounded-2xl border border-[#B69CFF]/30 bg-white/60 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#25243A]">Custom fields</h4>
              <p className="text-xs text-[#25243A]/50">Flexible extras like read time, author, level or tools used.</p>
            </div>
            <button
              type="button"
              onClick={addCustomField}
              className="flex items-center gap-1.5 rounded-xl border border-[#B69CFF]/40 px-3 py-2 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition"
            >
              <Plus size={14} /> Add field
            </button>
          </div>
          {form.custom_fields.length === 0 ? (
            <p className="text-xs text-[#25243A]/45">No custom fields yet.</p>
          ) : (
            <div className="space-y-2">
              {form.custom_fields.map((field, index) => (
                <div key={index} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={field.label}
                    onChange={(event) => updateCustomField(index, 'label', event.target.value)}
                    placeholder="Label (e.g. Read time)"
                    className="w-full sm:w-2/5 px-4 py-2.5 border border-[#B69CFF]/40 rounded-xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6]"
                  />
                  <input
                    value={field.value}
                    onChange={(event) => updateCustomField(index, 'value', event.target.value)}
                    placeholder="Value (e.g. 4 min read)"
                    className="w-full flex-1 px-4 py-2.5 border border-[#B69CFF]/40 rounded-xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6]"
                  />
                  <button
                    type="button"
                    onClick={() => removeCustomField(index)}
                    className="self-end sm:self-auto p-2 text-red-600 hover:bg-red-50 rounded-xl transition"
                    aria-label="Remove custom field"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={
              saving ||
              !allPass ||
              !form.facts_checked_box ||
              (form.status === 'published' &&
                (!factsFullyChecked || form.facts_to_check.length === 0))
            }
            className="px-6 py-3 bg-gradient-to-r from-[#8B5CF6] to-[#67DDF5] text-white rounded-2xl font-bold shadow-lg shadow-purple-300/50 hover:shadow-[0_0_34px_rgba(139,92,246,.55)] hover:-translate-y-0.5 transition-all disabled:opacity-60 flex items-center gap-2"
          >
            <Save size={18} /> {saving ? 'Saving...' : form.id ? 'Update blog post' : 'Add blog post'}
          </button>
          {!allPass && (
            <span className="text-xs text-red-600 flex items-center gap-1">
              <X size={12} /> {score.filter((c) => !c.pass).length} check baaki hain
            </span>
          )}
          {form.facts_to_check.length > 0 && factsUncheckedCount > 0 && (
            <span className="text-xs text-amber-700 flex items-center gap-1">
              <AlertCircle size={12} /> {factsUncheckedCount} facts unchecked
            </span>
          )}
          {!form.facts_checked_box && form.facts_to_check.length > 0 && (
            <span className="text-xs text-amber-700 flex items-center gap-1">
              <AlertCircle size={12} /> "Facts Checked" box tick karein
            </span>
          )}
          {form.id && (
            <a
              href={`${siteUrl}/blog/${form.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl border border-[#B69CFF]/40 px-4 py-3 text-sm font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition"
            >
              Preview post <ExternalLink size={14} />
            </a>
          )}
        </div>
      </form>

      <div className="glass rounded-3xl p-6 sm:p-10 border border-[#B69CFF]/30 shadow-sm relative overflow-hidden">
        <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full blur-2xl bg-[#67DDF5]/15" />
        <div className="relative z-10 flex items-center justify-between gap-3 mb-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#8B5CF6]">All blog posts</h3>
          <span className="text-xs font-semibold text-[#25243A]/45">{posts.length} total</span>
        </div>

        {posts.length === 0 ? (
          <div className="relative z-10 rounded-2xl border border-dashed border-[#B69CFF]/40 p-10 text-center">
            <FileText size={28} className="mx-auto text-[#B69CFF]" />
            <p className="mt-3 text-sm font-semibold text-[#25243A]">No blog posts yet</p>
            <p className="mt-1 text-xs text-[#25243A]/50">Add your first post using the form above.</p>
          </div>
        ) : (
          <div className="relative z-10 space-y-3">
            {posts.map((post) => (
              <div
                key={post.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#B69CFF]/25 bg-white/75 p-4 lg:flex-row lg:items-center"
              >
                <PostThumb post={post} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={post.status} />
                    {post.auto_published && (
                      <span className="rounded-full bg-[#E9DDFF] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8B5CF6] flex items-center gap-1">
                        <Zap size={10} /> Auto
                      </span>
                    )}
                    {post.category && (
                      <span className="rounded-full bg-[#F8F7FF] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8B5CF6]">
                        {post.category}
                      </span>
                    )}
                    <span className="text-[11px] text-[#25243A]/45">{formatDate(post.published_at)}</span>
                  </div>
                  <p className="mt-1.5 truncate text-sm font-bold text-[#25243A]">{post.title}</p>
                  <p className="truncate text-xs text-[#25243A]/55">/blog/{post.slug}</p>
                  {post.needs_review && (
                    <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                      <AlertCircle size={12} /> Needs review — SEO checks failed
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {post.auto_published && post.status === 'published' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const confirmed = await confirmDelete({
                          title: 'Unpublish auto-blog',
                          description: `Unpublish "${post.title}"? This will move it to Draft. Enter admin password.`,
                          confirmLabel: 'Unpublish',
                        });
                        if (!confirmed) return;
                        const { error } = await supabase
                          .from('blogs')
                          .update({ status: 'draft', auto_published: false, updated_at: new Date().toISOString() })
                          .eq('id', post.id);
                        if (error) {
                          setToast({ kind: 'error', message: error.message });
                          return;
                        }
                        setToast({ kind: 'success', message: 'Auto-blog unpublished to Draft.' });
                        load();
                      }}
                      className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 hover:border-amber-300 transition"
                      aria-label={`Unpublish ${post.title}`}
                    >
                      <EyeOff size={15} /> Unpublish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleStatus(post)}
                    title={post.status === 'published' ? 'Move to draft' : 'Publish'}
                    className="p-2 text-[#8B5CF6] hover:bg-[#F3EDFF] rounded-xl transition"
                    aria-label={post.status === 'published' ? 'Move to draft' : 'Publish'}
                  >
                    {post.status === 'published' ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <a
                    href={`${siteUrl}/blog/${post.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open public post"
                    className="p-2 text-[#25243A]/45 hover:bg-[#F8F7FF] rounded-xl transition"
                    aria-label="Open public post"
                  >
                    <ExternalLink size={16} />
                  </a>
                  <button
                    type="button"
                    onClick={() => startEdit(post)}
                    title="Edit post"
                    className="p-2 text-[#8B5CF6] hover:bg-[#F3EDFF] rounded-xl transition"
                    aria-label="Edit post"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(post)}
                    className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 hover:border-red-300 transition"
                    aria-label={`Delete ${post.title}`}
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatPill({ label, value }) {
  return (
    <span className="rounded-full border border-[#B69CFF]/35 bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#25243A]/65">
      {value} {label}
    </span>
  );
}

function StatusBadge({ status }) {
  const colorMap = {
    draft: 'bg-amber-50 text-amber-700',
    scheduled: 'bg-[#ECFDFF] text-[#0E7490]',
    published: 'bg-[#ECFDF5] text-[#166534]',
  };
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${colorMap[status] || colorMap.draft}`}
    >
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function PostThumb({ post }) {
  if (post.image_url) {
    return (
      <img
        src={post.image_url}
        alt=""
        onError={(e) => {
          e.target.src = 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 64 64%27%3E%3Crect width=%2764%27 height=%2764%27 rx=%2716%27 fill=%27%238B5CF6%27/%3E%3Ctext x=%2750%25%27 y=%2754%25%27 dominant-baseline=%27middle%27 text-anchor=%27middle%27 font-family=%27sans-serif%27 font-size=%2726%27 font-weight=%27700%27 fill=%27%23fff%27%3EJY%3C/text%3E%3C/svg%3E';
        }}
        className="h-16 w-24 shrink-0 rounded-xl border border-[#B69CFF]/30 object-cover"
      />
    );
  }
  return (
    <span className="grid h-16 w-24 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#67DDF5] text-2xl text-white">
      ✦
    </span>
  );
}

function Field({ label, value, onChange, textarea, rows = 3, type = 'text', placeholder, required }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-[#25243A]/60 mb-2">
        {label} {required && <span className="text-[#8B5CF6]">*</span>}
      </span>
      {textarea ? (
        <textarea
          rows={rows}
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
        />
      ) : (
        <input
          type={type}
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
        />
      )}
    </label>
  );
}
