import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Edit2,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Palette,
  Plus,
  Save,
  Trash2,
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
  category: '',
  status: 'draft',
  published_at: today(),
  font_family: 'Plus Jakarta Sans',
  font_size: '17px',
  text_color: '#25243A',
  custom_fields: [],
  sort_order: 0,
};

const siteUrl = import.meta.env.VITE_SITE_URL || '/portfolio/index.html';

const postToForm = (post) => ({
  ...EMPTY,
  ...post,
  short_description: post.short_description ?? '',
  content: post.content ?? '',
  image_url: post.image_url ?? '',
  category: post.category ?? '',
  status: post.status ?? 'draft',
  published_at: post.published_at ?? today(),
  font_family: post.font_family ?? EMPTY.font_family,
  font_size: post.font_size ?? EMPTY.font_size,
  text_color: post.text_color ?? EMPTY.text_color,
  custom_fields: Array.isArray(post.custom_fields) ? post.custom_fields : [],
  sort_order: post.sort_order ?? 0,
});

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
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

  useEffect(() => {
    load();
  }, []);

  const update = (field, value) => {
    if (field === 'slug') {
      setSlugLocked(true);
      setForm((current) => ({ ...current, slug: value }));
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

  const resetForm = () => {
    setForm({ ...EMPTY, published_at: today() });
    setSlugLocked(false);
    setError('');
  };

  const startEdit = (post) => {
    setForm(postToForm(post));
    setSlugLocked(true);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateCustomField = (index, field, value) => {
    setForm((current) => {
      const custom_fields = [...current.custom_fields];
      custom_fields[index] = { ...custom_fields[index], [field]: value };
      return { ...current, custom_fields };
    });
  };

  const addCustomField = () => {
    setForm((current) => ({
      ...current,
      custom_fields: [...current.custom_fields, { label: '', value: '' }],
    }));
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

    const payload = {
      title,
      slug,
      short_description: form.short_description.trim(),
      content: form.content,
      image_url: form.image_url.trim() || null,
      category: form.category.trim(),
      status: form.status,
      published_at: form.published_at || today(),
      font_family: form.font_family?.trim() || EMPTY.font_family,
      font_size: form.font_size?.trim() || EMPTY.font_size,
      text_color: /^#[0-9a-f]{6}$/i.test(form.text_color || '') ? form.text_color : EMPTY.text_color,
      custom_fields: form.custom_fields
        .map((field) => ({ label: field.label.trim(), value: field.value.trim() }))
        .filter((field) => field.label || field.value),
      sort_order: Number(form.sort_order) || 0,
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
    const status = post.status === 'published' ? 'draft' : 'published';
    const { error: updateError } = await supabase
      .from('blogs')
      .update({ status })
      .eq('id', post.id);
    if (updateError) {
      setToast({ kind: 'error', message: updateError.message });
      return;
    }
    if (form.id === post.id) setForm((current) => ({ ...current, status }));
    setToast({
      kind: 'success',
      message: status === 'published' ? 'Blog post published.' : 'Blog post moved to drafts.',
    });
    load();
  };

  const stats = useMemo(
    () => ({
      total: posts.length,
      published: posts.filter((post) => post.status === 'published').length,
      drafts: posts.filter((post) => post.status !== 'published').length,
    }),
    [posts]
  );

  if (loading) return <p className="text-sm text-[#25243A]/50">Loading blog posts...</p>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-3xl sm:text-4xl font-bold grad tracking-tight mb-2">Blog Manager</h2>
          <p className="text-sm text-[#25243A]/60">
            Write posts, upload covers and control what appears on the public blog.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatPill label="Posts" value={stats.total} />
          <StatPill label="Published" value={stats.published} />
          <StatPill label="Drafts" value={stats.drafts} />
        </div>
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

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Field label="Title" required value={form.title} onChange={(value) => update('title', value)} />
          <div>
            <label className="block">
              <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Slug</span>
              <div className="flex gap-2">
                <input
                  value={form.slug}
                  onChange={(event) => update('slug', event.target.value)}
                  placeholder="my-blog-post"
                  className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSlugLocked(true);
                    setForm((current) => ({ ...current, slug: slugify(current.title) }));
                  }}
                  className="shrink-0 rounded-2xl border border-[#B69CFF]/40 px-3 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition"
                >
                  Generate
                </button>
              </div>
            </label>
            <p className="mt-1.5 text-xs text-[#25243A]/45">Public URL: #/blog/{form.slug || 'your-slug'}</p>
          </div>
        </div>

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

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Category</span>
            <input
              list="blog-categories"
              value={form.category}
              onChange={(event) => update('category', event.target.value)}
              placeholder="Digital Marketing"
              className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
            />
            <datalist id="blog-categories">
              {['Digital Marketing', 'Web Development', 'AI Tools', 'Video Editing', 'Graphic Design', 'SEO', 'Content Creation'].map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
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

          <label className="block">
            <span className="block text-sm font-medium text-[#25243A]/60 mb-2">Status</span>
            <select
              value={form.status}
              onChange={(event) => update('status', event.target.value)}
              className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </label>
        </div>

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

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
          <ImageUpload
            label="Upload cover image"
            bucket="blog-images"
            value={form.image_url}
            onChange={(value) => update('image_url', value || '')}
          />
          <Field
            label="Or paste an image URL"
            value={form.image_url}
            onChange={(value) => update('image_url', value)}
            placeholder="https://..."
          />
        </div>

        <div className="relative z-10 rounded-2xl border border-[#B69CFF]/30 bg-white/60 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#25243A]">Custom fields</h4>
              <p className="text-xs text-[#25243A]/50">Flexible extras like reading time, author, level or tools used.</p>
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
                    placeholder="Value (e.g. 5 min read)"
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
            disabled={saving}
            className="px-6 py-3 bg-gradient-to-r from-[#8B5CF6] to-[#67DDF5] text-white rounded-2xl font-bold shadow-lg shadow-purple-300/50 hover:shadow-[0_0_34px_rgba(139,92,246,.55)] hover:-translate-y-0.5 transition-all disabled:opacity-60 flex items-center gap-2"
          >
            <Save size={18} /> {saving ? 'Saving...' : form.id ? 'Update blog post' : 'Add blog post'}
          </button>
          {form.id && (
            <a
              href={`${siteUrl}#/blog/${form.slug}`}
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
                    {post.category && (
                      <span className="rounded-full bg-[#F8F7FF] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8B5CF6]">
                        {post.category}
                      </span>
                    )}
                    <span className="text-[11px] text-[#25243A]/45">{formatDate(post.published_at)}</span>
                  </div>
                  <p className="mt-1.5 truncate text-sm font-bold text-[#25243A]">{post.title}</p>
                  <p className="truncate text-xs text-[#25243A]/55">#/blog/{post.slug}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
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
                    href={`${siteUrl}#/blog/${post.slug}`}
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
  const published = status === 'published';
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
        published ? 'bg-[#ECFDFF] text-[#0E7490]' : 'bg-amber-50 text-amber-700'
      }`}
    >
      {published ? 'Published' : 'Draft'}
    </span>
  );
}

function PostThumb({ post }) {
  if (post.image_url) {
    return (
      <img
        src={post.image_url}
        alt=""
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
