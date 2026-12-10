'use client';
import { useEffect, useRef, useState } from 'react';
import { Search, MapPin, Loader2 } from 'lucide-react';
import { get } from '@/lib/api';

// Google Places autocomplete via backend (/customer/maps/*). onPick({ lat, lng, address{...} })
export default function AddressSearch({ onPick, placeholder = 'Search area, street, society…', autoFocus }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const token = useRef(crypto.randomUUID());
  useEffect(() => {
    if (q.trim().length < 3) { setItems([]); return undefined; }
    const t = setTimeout(async () => {
      setBusy(true);
      try { setItems(await get('/maps/autocomplete', { q, sessionToken: token.current })); } catch { setItems([]); } finally { setBusy(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const pick = async (p) => {
    setBusy(true);
    try {
      const place = await get(`/maps/place/${p.placeId}`, { sessionToken: token.current });
      token.current = crypto.randomUUID();
      setQ(''); setItems([]);
      onPick({ lat: place.lat, lng: place.lng, address: place });
    } catch { /* ignore */ } finally { setBusy(false); }
  };
  return (
    <div className="relative">
      <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
      <input autoFocus={autoFocus} className="input pl-11 pr-10" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
      {busy && <Loader2 className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-stone-400" />}
      {items.length > 0 && (
        <ul className="absolute z-20 mt-2 max-h-72 w-full overflow-y-auto rounded-2xl border border-stone-200 bg-white py-1 shadow-xl">
          {items.map((p) => (
            <li key={p.placeId}><button type="button" onClick={() => pick(p)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-stone-50">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" /><span><span className="block text-sm font-medium">{p.main}</span><span className="block text-xs text-stone-500">{p.secondary}</span></span>
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
