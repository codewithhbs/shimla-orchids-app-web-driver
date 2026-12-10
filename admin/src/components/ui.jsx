import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, ImagePlus, Link2, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadImage, errMsg } from '../api/client.js';
import { imgSrc } from '../lib/format.js';
import { IMAGE_PRESETS, kb } from '../lib/imagePresets.js';

export const Spinner = ({ className = 'h-5 w-5' }) => <Loader2 className={`animate-spin text-brand-600 ${className}`} />;

export const PageLoader = () => <div className="flex h-64 items-center justify-center"><Spinner className="h-7 w-7" /></div>;

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-1">
      <span>
        <span className="block text-sm font-medium text-stone-800">{label}</span>
        {hint && <span className="block text-xs text-stone-500">{hint}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-brand-600' : 'bg-stone-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'left-5.5' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

export function Field({ label, children, hint, className = '' }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}</label>}
      {children}
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div className={`card flex max-h-[90vh] w-full flex-col ${wide ? 'max-w-3xl' : 'max-w-lg'}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-stone-100 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, children }) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end bg-stone-900/30" onMouseDown={onClose}>
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({ open, onClose, onConfirm, title = 'Are you sure?', text, busy, confirmText = 'Delete' }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn bg-red-600 text-white hover:bg-red-700" disabled={busy} onClick={onConfirm}>{busy && <Spinner className="h-4 w-4 text-white" />}{confirmText}</button></>}>
      <p className="text-sm text-stone-600">{text}</p>
    </Modal>
  );
}

// Upload to /admin/media (R2) or paste a URL. `preset` decides the server-side resize/compression and the
// size guide shown under the field (lib/imagePresets.js).
export function ImageField({ value, onChange, label = 'Image', aspect, preset = 'general' }) {
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const [urlMode, setUrlMode] = useState(false);
  const [last, setLast] = useState(null);
  const src = imgSrc(value);
  const guide = IMAGE_PRESETS[preset] || IMAGE_PRESETS.general;
  const box = aspect || guide.aspect;

  const pick = async (file) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return toast.error('Max 20 MB');
    setBusy(true);
    try {
      const m = await uploadImage(file, { preset });
      onChange(m.url);
      setLast(m);
      toast.success(`Uploaded · ${kb(m.originalSize)} → ${kb(m.size)}`);
      if (m.warning) toast(m.warning, { icon: '⚠️', duration: 6000 });
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); ref.current.value = ''; }
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="label mb-0">{label}</span>
        <button type="button" onClick={() => setUrlMode(!urlMode)} className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
          <Link2 className="h-3.5 w-3.5" />{urlMode ? 'Upload instead' : 'Paste URL'}
        </button>
      </div>
      {urlMode ? (
        <input className="input" placeholder="https://cdn.example.com/image.webp" value={value || ''} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <button type="button" onClick={() => ref.current.click()} disabled={busy}
          className={`group relative flex w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-stone-200 bg-stone-50 ${box} hover:border-brand-400`}>
          {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : value ? (
            <span className="px-3 text-center text-xs text-stone-500">{value}<br /><span className="text-stone-400">(not a full URL — click to upload)</span></span>
          ) : (
            <span className="flex flex-col items-center gap-1 px-2 text-center text-stone-400"><ImagePlus className="h-7 w-7" /><span className="text-xs">Click to upload</span><span className="text-[11px] font-medium text-stone-500">{guide.size} px</span></span>
          )}
          {busy && <span className="absolute inset-0 flex items-center justify-center bg-white/70"><Spinner className="h-6 w-6" /></span>}
          {src && !busy && <span className="absolute inset-0 hidden items-center justify-center bg-black/40 text-sm font-semibold text-white group-hover:flex">Change image</span>}
        </button>
      )}
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden onChange={(e) => pick(e.target.files[0])} />
      <p className="mt-1.5 text-[11px] leading-snug text-stone-500">
        <span className="font-semibold text-stone-700">Upload {guide.size} px</span> ({guide.ratio}){guide.tip ? ` · ${guide.tip}` : ''}. JPG/PNG/WebP up to 20 MB, auto-compressed.
        {last && <span className="mt-0.5 block text-brand-700">Saved {last.width}×{last.height}px · {kb(last.originalSize)} → {kb(last.size)}{last.warning ? <span className="block text-amber-600">{last.warning}</span> : null}</span>}
      </p>
    </div>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.total <= meta.limit) return null;
  const pages = Math.ceil(meta.total / meta.limit);
  return (
    <div className="flex items-center justify-between border-t border-stone-100 px-5 py-3 text-sm text-stone-500">
      <span>Page {meta.page} of {pages} · {meta.total} records</span>
      <div className="flex gap-1">
        <button className="btn-ghost px-2.5 py-1.5" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}><ChevronLeft className="h-4 w-4" /></button>
        <button className="btn-ghost px-2.5 py-1.5" disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export const Empty = ({ text = 'Nothing here yet', children }) => (
  <div className="flex flex-col items-center justify-center gap-2 py-14 text-center text-stone-400">
    <Inbox className="h-9 w-9" /><p className="text-sm">{text}</p>{children}
  </div>
);

export function StatCard({ label, value, icon: Icon, tone = 'brand', sub }) {
  const tones = { brand: 'bg-brand-50 text-brand-700', red: 'bg-red-50 text-red-600', amber: 'bg-amber-50 text-amber-600', sky: 'bg-sky-50 text-sky-600', stone: 'bg-stone-100 text-stone-600' };
  return (
    <div className="card flex items-center gap-4 p-5">
      {Icon && <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="h-5 w-5" /></div>}
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
        <p className="text-2xl font-bold text-stone-900">{value}</p>
        {sub && <p className="text-xs text-stone-500">{sub}</p>}
      </div>
    </div>
  );
}
