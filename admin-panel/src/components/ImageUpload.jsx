import { useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { useDeleteGuard } from '../contexts/DeleteGuardContext';
import { Upload, Trash2, Link } from 'lucide-react';

const MAX_FILE_SIZE = 300 * 1024; // 300 KB
const MAX_DIMENSION = 1600;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function ImageUpload({ value, onChange, label = 'Image', bucket = 'site-images' }) {
  const confirmDelete = useDeleteGuard();
  const inputRef = useRef(null);
  const pasteInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [pasteError, setPasteError] = useState('');

  const compressImage = (file) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.9;
        const tryCompress = (q) => {
          const dataUrl = canvas.toDataURL(file.type, q);
          const byteSize = (dataUrl.length - dataUrl.indexOf(',') - 1) * (3 / 4);
          if (byteSize <= MAX_FILE_SIZE || q <= 0.4) {
            resolve(dataUrl);
          } else {
            tryCompress(Math.max(q - 0.1, 0.4));
          }
        };
        tryCompress(quality);
      };
      img.onerror = () => reject(new Error('Cannot read image file.'));
      img.src = URL.createObjectURL(file);
    });
  };

  const dataUrlToFile = (dataUrl, fileName) => {
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new File([u8arr], fileName, { type: mime });
  };

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setError('');
    setPasteError('');

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Only JPG, PNG and WEBP images are allowed.');
      return;
    }

    setUploading(true);
    try {
      let uploadData = file;
      if (file.size > MAX_FILE_SIZE) {
        const compressed = await compressImage(file);
        uploadData = dataUrlToFile(compressed, file.name.replace(/\.[^/.]+$/, '') + (file.type === 'image/jpeg' ? '.jpg' : file.type === 'image/png' ? '.png' : '.webp'));
      }

      const fileName = `${Date.now()}-${uploadData.name.replace(/\s+/g, '-')}`;
      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(fileName, uploadData, { upsert: true, cacheControl: '3600' });
      if (uploadError) {
        setError(uploadError.message);
        setUploading(false);
        return;
      }
      const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
      onChange(data.publicUrl);
      setUploading(false);
      inputRef.current.value = '';
    } catch (err) {
      setError(err.message || 'Compression failed.');
      setUploading(false);
    }
  };

  const handlePasteLink = async (e) => {
    e.preventDefault();
    const url = pasteInputRef.current?.value.trim();
    if (!url) return;
    setPasteError('');

    if (!/^https?:\/\//i.test(url)) {
      setPasteError('URL must start with https://');
      return;
    }

    onChange(url);
    pasteInputRef.current.value = '';
  };

  const handleRemove = async () => {
    const confirmed = await confirmDelete({
      title: 'Remove image',
      description: 'Enter your admin password to remove this image.',
      confirmLabel: 'Remove',
    });
    if (confirmed) onChange(null);
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-muted block">{label}</label>
      <div className="flex items-center gap-3">
        {value && (
          <div className="relative">
            <img
              src={value}
              alt=""
              onError={(ev) => {
                ev.target.src = 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 64 64%27%3E%3Crect width=%2764%27 height=%2764%27 rx=%2716%27 fill=%27%238B5CF6%27/%3E%3Ctext x=%2750%25%27 y=%2754%25%27 dominant-baseline=%27middle%27 text-anchor=%27middle%27 font-family=%27sans-serif%27 font-size=%2726%27 font-weight=%27700%27 fill=%27%23fff%27%3EJY%3C/text%3E%3C/svg%3E';
              }}
              className="w-24 h-24 object-cover rounded-md border border-[#B69CFF]/30 bg-white"
            />
            <button type="button" onClick={handleRemove} className="absolute -top-2 -right-2 p-1.5 bg-red-600 text-white rounded-full hover:bg-red-700 transition">
              <Trash2 size={14} />
            </button>
          </div>
        )}
        <div className="flex-1 flex flex-col gap-2">
          <label className="px-4 py-2 rounded-md border border-[#B69CFF]/40 text-sm text-muted hover:border-lavender hover:text-lavender transition cursor-pointer flex items-center gap-2 disabled:opacity-50">
            {uploading ? 'Uploading...' : <><Upload size={16} /> {label}</>}
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              className="hidden"
              disabled={uploading}
            />
          </label>
          <form onSubmit={handlePasteLink} className="flex gap-2">
            <input
              ref={pasteInputRef}
              type="text"
              placeholder="https://image.jpg"
              className="flex-1 px-3 py-2 border border-[#B69CFF]/40 rounded-md bg-white/80 text-[#25243A] text-sm outline-none focus:border-[#8B5CF6]"
            />
            <button
              type="submit"
              disabled={uploading}
              className="px-3 py-2 rounded-md border border-[#B69CFF]/40 text-xs font-semibold text-[#8B5CF6] hover:bg-[#F3EDFF] transition disabled:opacity-50"
            >
              <Link size={14} /> Add
            </button>
          </form>
          {error && <p className="text-xs text-red-600">{error}</p>}
          {pasteError && <p className="text-xs text-red-600">{pasteError}</p>}
        </div>
      </div>
    </div>
  );
}
