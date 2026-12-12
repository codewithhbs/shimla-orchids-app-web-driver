import { useEffect, useState } from 'react';
import { X, Plus } from 'lucide-react';
import { get } from '../api/client.js';

const split = (v) => String(v || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);

// value is a comma separated string (what the product form stores)
export default function ProductTags({ value, onChange, name }) {
  const [text, setText] = useState('');
  const [sugg, setSugg] = useState({ used: [], names: [] });
  const tags = split(value);

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      // admin get() returns the whole envelope { success, data }
      get('/products/tags', { name: name || '' })
        .then((r) => { if (live) setSugg({ used: r?.data?.used || [], names: r?.data?.names || [] }); })
        .catch(() => {});
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [name]);

  const set = (list) => onChange([...new Set(list)].join(', '));
  const add = (raw) => { const list = split(raw); if (list.length) set([...tags, ...list]); setText(''); };

  const typed = text.trim().toLowerCase();
  const offer = [...new Set([...sugg.names, ...sugg.used])]
    .filter((t) => !tags.includes(t) && (!typed || t.includes(typed)))
    .slice(0, 16);

  return (
    <div>
      <div className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2 py-1.5 focus-within:border-brand-500">
        {tags.map((t) => (
          <span key={t} className="badge bg-brand-50 text-brand-800">{t}<button type="button" aria-label={`Remove ${t}`} onClick={() => set(tags.filter((x) => x !== t))}><X className="h-3 w-3" /></button></span>
        ))}
        <input className="min-w-32 flex-1 bg-transparent px-1 py-1 text-sm outline-none" value={text} placeholder="Type a tag, press Enter"
          onChange={(e) => setText(e.target.value)} onBlur={() => add(text)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(text); }
            if (e.key === 'Backspace' && !text && tags.length) set(tags.slice(0, -1));
          }} />
      </div>
      {offer.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {offer.map((t) => (
            <button type="button" key={t} onMouseDown={(e) => e.preventDefault()} onClick={() => add(t)} className="badge bg-stone-100 text-stone-700 hover:bg-brand-50"><Plus className="h-3 w-3" />{t}</button>
          ))}
        </div>
      )}
    </div>
  );
}
