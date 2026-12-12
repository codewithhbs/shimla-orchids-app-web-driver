import { useState } from 'react';
import { X } from 'lucide-react';

const PRESETS = ['New Arrival', 'Imported', 'Best Seller', 'Fresh', 'Organic', 'Seasonal', 'Premium', 'Limited Stock'];
const MAX = 3;

// Labels printed on the product card (website + app)
export default function ProductBadges({ value, onChange }) {
  const [text, setText] = useState('');
  const picked = value || [];
  const has = (b) => picked.some((x) => x.toLowerCase() === b.toLowerCase());
  const toggle = (b) => onChange(has(b) ? picked.filter((x) => x.toLowerCase() !== b.toLowerCase()) : [...picked, b].slice(0, MAX));
  const addCustom = () => {
    const b = text.trim().slice(0, 24);
    if (b && !has(b) && picked.length < MAX) onChange([...picked, b]);
    setText('');
  };
  const custom = picked.filter((b) => !PRESETS.includes(b));

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {[...PRESETS, ...custom].map((b) => (
          <button type="button" key={b} aria-pressed={has(b)} disabled={!has(b) && picked.length >= MAX} onClick={() => toggle(b)}
            className={`badge !px-3 !py-1.5 disabled:opacity-40 ${has(b) ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-brand-50'}`}>
            {b}{has(b) && <X className="ml-1 h-3 w-3" />}
          </button>
        ))}
      </div>
      <input className="input mt-2" value={text} maxLength={24} disabled={picked.length >= MAX}
        placeholder={picked.length >= MAX ? `Maximum ${MAX} badges` : 'Own badge (e.g. Kashmir Special) — press Enter'}
        onChange={(e) => setText(e.target.value)} onBlur={addCustom}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }} />
    </div>
  );
}
