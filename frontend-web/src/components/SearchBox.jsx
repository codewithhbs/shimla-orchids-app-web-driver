'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Tag } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { api } from '@/lib/api';
import { img, rupees } from '@/lib/format';

export default function SearchBox({ className = '', onDone }) {
  const router = useRouter();
  const { location } = useApp();
  const [q, setQ] = useState('');
  const [data, setData] = useState({ q: '', products: [], tags: [] });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef(null);
  const listId = useId();
  const term = q.trim();
  const fresh = data.q === term && term.length >= 2;

  useEffect(() => {
    if (term.length < 2) return undefined;
    let live = true;
    const t = setTimeout(() => {
      api('/search/suggest', { params: { q: term, ...(location?.store && { store: location.store }) }, auth: false })
        .then((r) => { if (live) { setData({ q: term, ...r.data }); setActive(-1); } })
        .catch(() => {});
    }, 200);
    return () => { live = false; clearTimeout(t); };
  }, [term, location?.store]);

  useEffect(() => {
    const onDown = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const go = (href) => {
    setOpen(false);
    router.push(href);
    onDone?.();
  };
  const searchFor = (text) => { setQ(text); go(`/products?q=${encodeURIComponent(text.trim())}`); };

  const options = fresh ? [
    ...data.products.map((p) => ({ key: p._id, run: () => { setQ(''); go(`/products/${p.slug}`); }, product: p })),
    ...data.tags.map((t) => ({ key: `tag-${t}`, run: () => searchFor(t), tag: t })),
  ] : [];

  const onKeyDown = (e) => {
    if (e.key === 'Escape') setOpen(false);
    if (!options.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : options.length) + (i < 0 && e.key === 'ArrowUp' ? 1 : 0)) % options.length);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (open && options[active]) options[active].run();
    else searchFor(q);
  };

  const row = (i) => `flex w-full items-center gap-3 px-4 py-2 text-left ${i === active ? 'bg-brand-50' : 'hover:bg-stone-50'}`;

  return (
    <div ref={boxRef} className={`relative min-w-0 ${className}`}>
      <form role="search" onSubmit={submit} className="group flex h-11 w-full min-w-0 items-center rounded-full border border-brand-700/15 bg-brand-50/60 pl-4 pr-1 transition focus-within:border-brand-600 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-100 lg:h-12">
        <Search className="h-[18px] w-[18px] shrink-0 text-brand-700" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open && fresh}
          aria-controls={listId}
          autoComplete="off"
          aria-label="Search products"
          placeholder="Search apple, सेब, aam, tamatar…"
          className="h-full w-full min-w-0 bg-transparent px-3 text-sm text-stone-800 outline-none placeholder:text-stone-400"
        />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="rounded-full p-1.5 text-stone-400 hover:text-stone-700">
            <X className="h-4 w-4" />
          </button>
        )}
        <button type="submit" aria-label="Search" className="flex h-9 shrink-0 items-center rounded-full bg-brand-700 px-3 text-sm font-semibold text-white transition hover:bg-brand-800 lg:h-10 lg:px-5">
          <Search className="h-4 w-4 lg:hidden" />
          <span className="hidden lg:inline">Search</span>
        </button>
      </form>

      {open && fresh && (
        <div id={listId} role="listbox" className="absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-brand-700/10 bg-white py-2 shadow-2xl shadow-brand-900/15">
          {!options.length && <p className="px-4 py-3 text-sm text-stone-500">No match for “{term}”</p>}
          {options.map((o, i) => (
            <button type="button" role="option" aria-selected={i === active} key={o.key} onClick={o.run} onMouseEnter={() => setActive(i)} className={row(i)}>
              {o.product ? (
                <>
                  <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-stone-50">
                    {img(o.product.image) && <img src={img(o.product.image)} alt="" className="h-full w-full object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-stone-800">{o.product.name}</span>
                    <span className="block text-xs text-stone-500">{o.product.label}</span>
                  </span>
                  {o.product.price != null && <span className="text-sm font-extrabold text-stone-900">{rupees(o.product.price)}</span>}
                </>
              ) : (
                <>
                  <Tag className="h-4 w-4 shrink-0 text-brand-600" />
                  <span className="truncate text-sm text-stone-700">{o.tag}</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
