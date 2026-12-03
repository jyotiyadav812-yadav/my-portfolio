import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit2, Save, Trash2, ToggleRight, ToggleLeft } from 'lucide-react';
import { supabase } from '../supabaseClient';
import ImageUpload from '../components/ImageUpload';
import Toast from '../components/Toast';
import { useDeleteGuard } from '../contexts/DeleteGuardContext';

const EMPTY = {
  title: '',
  description: '',
  content: '',
  image_url: '',
  category: 'General',
  slug: '',
  sort_order: 0,
  is_published: true,
};

export default function Blog() {
  const confirmDelete = useDeleteGuard();
  const [blogs, setBlogs] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const load = async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .from('blogs')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setBlogs(data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const update = (field, value) => setForm({ ...form, [field]: value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    const slug = form.slug || form.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    const payload = {
      title: form.title,
      description: form.description,
      content: form.content,
      image_url: form.image_url,
      category: form.category,
      slug: slug,
      sort_order: form.sort_order || blogs.length + 1,
      is_published: form.is_published,
    };

    const { error: err } = form.id
      ? await supabase.from('blogs').update(payload).eq('id', form.id)
      : await supabase.from('blogs').insert([payload]);
    setSaving(false);

    if (err) setToast({ kind: 'error', message: err.message });
    else {
      setForm(EMPTY);
      setToast({ kind: 'success', message: form.id ? 'Blog post updated.' : 'Blog post added.' });
      load();
    }
  };

  const startEdit = (blog) => setForm({ ...blog });

  const handleDelete = async (blog) => {
    const confirmed = await confirmDelete({
      title: 'Delete blog post',
      description: `Delete "${blog.title}"? This cannot be undone. Enter your admin password to confirm.`,
    });
    if (!confirmed) return;
    const { error: err } = await supabase.from('blogs').delete().eq('id', blog.id);
    if (err) setToast({ kind: 'error', message: err.message });
    else {
      if (form.id === blog.id) setForm(EMPTY);
      setToast({ kind: 'success', message: 'Blog post deleted.' });
      load();
    }
  };

  const move = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= blogs.length) return;
    const next = [...blogs];
    [next[index], next[target]] = [next[target], next[index]];
    setBlogs(next);
    const results = await Promise.all(
      next.map((blog, i) => supabase.from('blogs').update({ sort_order: i + 1 }).eq('id', blog.id))
    );
    const failed = results.find((result) => result.error);
    if (failed) {
      setToast({ kind: 'error', message: failed.error.message });
      load();
    }
  };

  if (loading) return <p className="text-sm text-[#25243A]/50">Loading blogs...</p>;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl sm:text-4xl font-bold grad tracking-tight mb-2">Blog</h2>
        <p className="text-sm text-[#25243A]/60">Add, edit, and publish blog posts. Each post gets a dedicated detail page.</p>
      </div>

      <Toast toast={toast} onRemove={() => setToast(null)} />
      {error && <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm shadow-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="glass rounded-3xl p-8 sm:p-12 border border-[#B69CFF]/30 shadow-sm relative overflow-hidden space-y-6">
        <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full blur-2xl bg-[#8B5CF6]/15" />
        <div className="relative z-10 flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#8B5CF6]">{form.id ? 'Edit blog post' : 'Add a blog post'}</h3>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm(EMPTY)}
              className="text-xs font-medium text-[#25243A]/60 hover:text-[#8B5CF6] transition"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Field label="Title" required value={form.title} onChange={(v) => update('title', v)} />
          <Field label="Slug (URL)" value={form.slug} placeholder="my-blog-post" onChange={(v) => update('slug', v)} />
        </div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Field label="Category" value={form.category} placeholder="e.g. Development" onChange={(v) => update('category', v)} />
          <div className="flex items-end gap-2">
            <label className="text-sm font-medium text-[#25243A]/60">Publish</label>
            <button
              type="button"
              onClick={() => update('is_published', !form.is_published)}
              className={`relative w-12 h-6 rounded-full ${form.is_published ? 'bg-[#8B5CF6]' : 'bg-[#F8F7FF] border border-[#B69CFF]/40'} transition-all`}
            >
              <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-all ${form.is_published ? 'translate-x-6' : ''}`} />
            </button>
          </div>
        </div>

        <div className="relative z-10 block">
          <Field label="Description (excerpt)" textarea value={form.description} onChange={(v) => update('description', v)} />
        </div>

        <div className="relative z-10 block">
          <Field label="Content (HTML)" textarea rows={8} value={form.content} onChange={(v) => update('content', v)} />
        </div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
          <Field label="Sort order" type="number" value={form.sort_order} onChange={(v) => update('sort_order', Number(v))} />
        </div>

        <div className="relative z-10 block">
          <ImageUpload label="Blog image" value={form.image_url} onChange={(v) => update('image_url', v)} />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="relative z-10 px-6 py-3 bg-gradient-to-r from-[#8B5CF6] to-[#67DDF5] text-white rounded-2xl font-bold shadow-lg shadow-purple-300/50 hover:shadow-[0_0_34px_rgba(139,92,246,.55)] hover:-translate-y-0.5 transition-all disabled:opacity-60 flex items-center gap-2"
        >
          <Save size={18} /> {saving ? 'Saving...' : form.id ? 'Update blog post' : 'Add blog post'}
        </button>
      </form>

      <div className="glass rounded-3xl p-6 sm:p-12 border border-[#B69CFF]/30 shadow-sm relative overflow-hidden">
        <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full blur-2xl bg-[#67DDF5]/15" />

        <div className="relative z-10 space-y-4 md:hidden">
          {blogs.length === 0 ? (
            <p className="p-8 text-center text-[#25243A]/50">No blog posts yet.</p>
          ) : (
            blogs.map((blog, index) => (
              <div key={blog.id} className="rounded-2xl border border-[#B69CFF]/30 bg-white/80 p-4">
                <div className="flex items-center gap-3">
                  <BlogThumb blog={blog} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#25243A]">{blog.title}</p>
                    <p className="truncate text-xs text-[#25243A]/50">{blog.category}</p>
                  </div>
                </div>
                <div className="mt-2 flex gap-2 text-xs">
                  <span className={`px-2 py-0.5 rounded-full text-[#25243A]/60 ${blog.is_published ? 'text-green-600 bg-green-50' : 'text-[#25243A]/40'}`}>
                    {blog.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <div className="mt-3">
                  <BlogActions
                    blog={blog}
                    index={index}
                    total={blogs.length}
                    onMove={move}
                    onEdit={startEdit}
                    onDelete={handleDelete}
                  />
                </div>
              </div>
            ))
          )}
        </div>

        <div className="relative z-10 hidden overflow-x-auto md:block">
          <table className="w-full text-left">
            <thead className="bg-[#F8F7FF]/50">
              <tr className="text-xs font-bold text-[#25243A]/60 uppercase tracking-wider">
                <th className="px-4 py-4">Post</th>
                <th className="px-4 py-4 hidden md:table-cell">Category</th>
                <th className="px-4 py-4 hidden lg:table-cell">Order</th>
                <th className="px-4 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {blogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-[#25243A]/50">No blog posts yet.</td>
                </tr>
              ) : (
                blogs.map((blog, index) => (
                  <tr key={blog.id} className="border-t border-[#B69CFF]/20">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-4">
                        <BlogThumb blog={blog} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#25243A] truncate">{blog.title}</p>
                          <p className="text-xs text-[#25243A]/50 truncate">{blog.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 hidden md:table-cell text-xs text-[#8B5CF6]">{blog.category}</td>
                    <td className="px-4 py-4 hidden lg:table-cell text-sm text-[#25243A]/50">{blog.sort_order}</td>
                    <td className="px-4 py-4">
                      <BlogActions
                        blog={blog}
                        index={index}
                        total={blogs.length}
                        onMove={move}
                        onEdit={startEdit}
                        onDelete={handleDelete}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function getGradientColors(category) {
  const map = {
    'Development': ['#8B5CF6', '#67DDF5'],
    'AI Tools': ['#B69CFF', '#FFD6EA'],
    'Learning': ['#67DDF5', '#B69CFF'],
    'Video Editing': ['#FFB6D9', '#8B5CF6'],
    'Career': ['#67DDF5', '#8B5CF6'],
    'SEO': ['#FFD6EA', '#67DDF5'],
    'Content Creation': ['#8B5CF6', '#B69CFF'],
    'General': ['#8B5CF6', '#67DDF5'],
  };
  return map[category] || ['#8B5CF6', '#67DDF5'];
}

function BlogThumb({ blog }) {
  if (blog.image_url) {
    return <img src={blog.image_url} alt="" className="w-12 h-12 shrink-0 rounded-xl object-cover border border-[#B69CFF]/30" />;
  }
  const [from, to] = getGradientColors(blog.category);
  return (
    <span
      className="w-12 h-12 shrink-0 rounded-xl grid place-items-center text-xl"
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      {blog.category.charAt(0)}
    </span>
  );
}

function BlogActions({ blog, index, total, onMove, onEdit, onDelete }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <button
        type="button"
        onClick={() => onMove(index, -1)}
        disabled={index === 0}
        className="p-2 text-[#25243A]/40 hover:bg-[#F8F7FF] rounded-xl disabled:opacity-40 transition"
        aria-label="Move up"
      >
        <ArrowUp size={16} />
      </button>
      <button
        type="button"
        onClick={() => onMove(index, 1)}
        disabled={index === total - 1}
        className="p-2 text-[#25243A]/40 hover:bg-[#F8F7FF] rounded-xl disabled:opacity-40 transition"
        aria-label="Move down"
      >
        <ArrowDown size={16} />
      </button>
      <button
        type="button"
        onClick={() => onEdit(blog)}
        className="p-2 text-[#8B5CF6] hover:bg-[#F3EDFF] rounded-xl transition"
        aria-label="Edit"
      >
        <Edit2 size={16} />
      </button>
      <button
        type="button"
        onClick={() => onDelete(blog)}
        className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 hover:border-red-300 transition"
        aria-label={`Delete ${blog.title}`}
      >
        <Trash2 size={15} /> Delete
      </button>
    </div>
  );
}

function Field({ label, value, onChange, textarea, rows, type = 'text', placeholder }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-[#25243A]/60 mb-2">{label}</span>
      {textarea ? (
        <textarea rows={rows || 3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all" />
      ) : (
        <input type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full px-4 py-3 border border-[#B69CFF]/40 rounded-2xl bg-white/80 text-[#25243A] outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition-all" />
      )}
    </label>
  );
}
