import { useEffect, useMemo, useRef, useState } from 'react';
import { X, ChevronDown, Search, MapPin, Plus, Trash2, Crosshair } from 'lucide-react';
import { get, api } from '../api/client.js';
import { useDebounce } from '../lib/hooks.js';
import { Field, ImageField, Toggle, Spinner } from './ui.jsx';
import { loadGoogleMaps } from '../lib/googleMaps.js';
import { imgSrc } from '../lib/format.js';

/* ---------- small inputs ---------- */

// value in paise, shows rupees
export function MoneyInput({ value, onChange, ...rest }) {
  const [text, setText] = useState(value == null || value === '' ? '' : String(value / 100));
  useEffect(() => {
    const cur = text === '' ? null : Math.round(Number(text) * 100);
    if (cur !== value) setText(value == null || value === '' ? '' : String(value / 100));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className="relative">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-stone-400">₹</span>
      <input {...rest} type="number" step="0.01" min="0" className="input pl-7" value={text}
        onChange={(e) => { setText(e.target.value); onChange(e.target.value === '' ? null : Math.round(Number(e.target.value) * 100)); }} />
    </div>
  );
}

export function TagsInput({ value = [], onChange, placeholder = 'Type and press Enter', pattern }) {
  const [t, setT] = useState('');
  const add = () => {
    const parts = t.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean).filter((x) => !pattern || pattern.test(x));
    if (parts.length) onChange([...new Set([...(value || []), ...parts])]);
    setT('');
  };
  return (
    <div className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2 py-1.5 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
      {(value || []).map((v) => (
        <span key={v} className="badge bg-brand-50 text-brand-800">{v}<button type="button" onClick={() => onChange(value.filter((x) => x !== v))}><X className="h-3 w-3" /></button></span>
      ))}
      <input className="min-w-24 flex-1 bg-transparent px-1 py-1 text-sm outline-none" value={t} placeholder={placeholder}
        onChange={(e) => setT(e.target.value)} onBlur={add}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } if (e.key === 'Backspace' && !t && value?.length) onChange(value.slice(0, -1)); }} />
    </div>
  );
}

const idOf = (v) => (v && typeof v === 'object' ? v._id : v);

// Async searchable select against an admin list endpoint
export function RefSelect({ endpoint, value, onChange, multiple, labelKey = 'name', label: labelFn, params, placeholder = 'Select…', disabled, allowClear = true }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [known, setKnown] = useState({});
  const box = useRef();
  const search = useDebounce(q, 300);
  const show = (o) => (labelFn ? labelFn(o) : o?.[labelKey]) || '—';
  const pkey = JSON.stringify(params || {});

  // remember labels for objects passed as value
  useEffect(() => {
    const vals = multiple ? value || [] : value ? [value] : [];
    const add = {};
    for (const v of vals) if (v && typeof v === 'object') add[v._id] = v;
    if (Object.keys(add).length) setKnown((k) => ({ ...k, ...add }));
  }, [value, multiple]);

  useEffect(() => {
    if (!open) return;
    let off = false;
    setBusy(true);
    get(endpoint, { limit: 50, ...(search && { q: search }), ...JSON.parse(pkey) })
      .then((r) => { if (!off) { setItems(r.data || []); setKnown((k) => ({ ...k, ...Object.fromEntries((r.data || []).map((o) => [o._id, o])) })); } })
      .catch(() => {}).finally(() => !off && setBusy(false));
    return () => { off = true; };
  }, [open, search, endpoint, pkey]);

  // load labels for bare ids
  useEffect(() => {
    const ids = (multiple ? value || [] : value ? [value] : []).map(idOf).filter((id) => id && !known[id]);
    if (!ids.length) return;
    get(endpoint, { limit: 100, ...JSON.parse(pkey) }).then((r) => setKnown((k) => ({ ...k, ...Object.fromEntries((r.data || []).map((o) => [o._id, o])) }))).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const selected = multiple ? (value || []).map(idOf) : idOf(value);
  const pick = (o) => {
    if (multiple) onChange(selected.includes(o._id) ? selected.filter((x) => x !== o._id) : [...selected, o._id]);
    else { onChange(o._id); setOpen(false); }
  };

  return (
    <div ref={box} className="relative">
      <button type="button" disabled={disabled} onClick={() => setOpen(!open)} className="input flex min-h-[42px] items-center justify-between gap-2 text-left">
        <span className="flex min-w-0 flex-1 flex-wrap gap-1">
          {multiple ? (selected.length ? selected.map((id) => (
            <span key={id} className="badge bg-brand-50 text-brand-800">{known[id] ? show(known[id]) : '…'}
              <X className="h-3 w-3 cursor-pointer" onClick={(e) => { e.stopPropagation(); onChange(selected.filter((x) => x !== id)); }} /></span>
          )) : <span className="text-stone-400">{placeholder}</span>)
            : <span className={`truncate ${selected ? '' : 'text-stone-400'}`}>{selected ? (known[selected] ? show(known[selected]) : '…') : placeholder}</span>}
        </span>
        <span className="flex items-center gap-1">
          {allowClear && !multiple && selected && !disabled && <X className="h-4 w-4 text-stone-400 hover:text-stone-700" onClick={(e) => { e.stopPropagation(); onChange(null); }} />}
          <ChevronDown className="h-4 w-4 text-stone-400" />
        </span>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-stone-100 px-3"><Search className="h-4 w-4 text-stone-400" />
            <input autoFocus className="w-full py-2.5 text-sm outline-none" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="max-h-60 overflow-y-auto py-1">
            {busy ? <div className="flex justify-center py-4"><Spinner /></div> : !items.length ? <p className="px-3 py-3 text-sm text-stone-400">No results</p>
              : items.map((o) => {
                const on = multiple ? selected.includes(o._id) : selected === o._id;
                return <button type="button" key={o._id} onClick={() => pick(o)} className={`block w-full px-3 py-2 text-left text-sm hover:bg-stone-50 ${on ? 'bg-brand-50 font-semibold text-brand-800' : ''}`}>{show(o)}</button>;
              })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Location picker: Places autocomplete (backend) + map ---------- */

let mapsCfg = null;
const getMapsCfg = async () => {
  if (mapsCfg) return mapsCfg;
  try { mapsCfg = (await get('/maps')).data; } catch { mapsCfg = {}; }
  return mapsCfg;
};

export function AddressSearch({ onPick, placeholder = 'Search area, street, landmark…' }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const token = useMemo(() => crypto.randomUUID?.() || String(Date.now()), []);
  const s = useDebounce(q, 350);
  useEffect(() => {
    if (s.trim().length < 3) { setList([]); return; }
    let off = false;
    setBusy(true);
    get('/maps/autocomplete', { q: s, sessionToken: token }).then((r) => !off && (setList(r.data), setOpen(true))).catch(() => !off && setList([])).finally(() => !off && setBusy(false));
    return () => { off = true; };
  }, [s, token]);
  const choose = async (p) => {
    setOpen(false); setQ(p.text); setBusy(true);
    try { onPick((await get(`/maps/place/${p.placeId}`, { sessionToken: token })).data); } finally { setBusy(false); }
  };
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
      <input className="input pl-9 pr-9" value={q} placeholder={placeholder} onChange={(e) => setQ(e.target.value)} onFocus={() => list.length && setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 200)} />
      {busy && <Spinner className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2" />}
      {open && list.length > 0 && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg">
          {list.map((p) => (
            <button type="button" key={p.placeId} onMouseDown={() => choose(p)} className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-stone-50">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <span><span className="block text-sm font-medium">{p.main}</span><span className="block text-xs text-stone-500">{p.secondary}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// value: GeoJSON point { type:'Point', coordinates:[lng,lat] }
export function LocationPicker({ value, onChange, onAddress }) {
  const el = useRef();
  const map = useRef();
  const marker = useRef();
  const [err, setErr] = useState('');
  const lat = value?.coordinates?.[1];
  const lng = value?.coordinates?.[0];

  const set = (la, ln, fromMap) => {
    onChange({ type: 'Point', coordinates: [Number(Number(ln).toFixed(6)), Number(Number(la).toFixed(6))] });
    if (fromMap && onAddress) get('/maps/reverse', { lat: la, lng: ln }).then((r) => r.data[0] && onAddress(r.data[0])).catch(() => {});
  };

  useEffect(() => {
    let off = false;
    getMapsCfg().then((c) => loadGoogleMaps(c.webKey).then((gm) => {
      if (off || !el.current) return;
      const center = lat != null ? { lat, lng } : { lat: c.defaultLat || 28.7, lng: c.defaultLng || 77.1 };
      map.current = new gm.Map(el.current, { center, zoom: lat != null ? 16 : 12, mapTypeControl: false, streetViewControl: false });
      marker.current = new gm.Marker({ position: center, map: map.current, draggable: true, visible: lat != null });
      marker.current.addListener('dragend', (e) => set(e.latLng.lat(), e.latLng.lng(), true));
      map.current.addListener('click', (e) => { marker.current.setPosition(e.latLng); marker.current.setVisible(true); set(e.latLng.lat(), e.latLng.lng(), true); });
    })).catch((e) => !off && setErr(e.message));
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!map.current || lat == null) return;
    const p = { lat, lng };
    marker.current.setPosition(p); marker.current.setVisible(true);
    if (!map.current.getBounds()?.contains(p)) map.current.panTo(p);
  }, [lat, lng]);

  const gps = () => navigator.geolocation?.getCurrentPosition((p) => { set(p.coords.latitude, p.coords.longitude, true); map.current?.setZoom(16); map.current?.panTo({ lat: p.coords.latitude, lng: p.coords.longitude }); });

  return (
    <div className="space-y-2">
      <AddressSearch onPick={(a) => { set(a.lat, a.lng); onAddress?.(a); map.current?.setZoom(16); }} />
      {err ? <div className="rounded-xl bg-stone-50 p-4 text-xs text-stone-500">{err}. You can still search above or type coordinates.</div>
        : <div className="relative"><div ref={el} className="h-56 w-full rounded-xl bg-stone-100" />
          <button type="button" onClick={gps} title="My location" className="absolute bottom-3 right-3 rounded-lg bg-white p-2 shadow"><Crosshair className="h-4 w-4" /></button></div>}
      <div className="grid grid-cols-2 gap-2">
        <input className="input" type="number" step="any" placeholder="Latitude" value={lat ?? ''} onChange={(e) => e.target.value && set(e.target.value, lng ?? 0)} />
        <input className="input" type="number" step="any" placeholder="Longitude" value={lng ?? ''} onChange={(e) => e.target.value && set(lat ?? 0, e.target.value)} />
      </div>
    </div>
  );
}

/* ---------- SEO + key/value ---------- */

export function SeoFields({ value = {}, onChange }) {
  const v = value || {};
  const set = (k, x) => onChange({ ...v, [k]: x });
  return (
    <div className="grid gap-3 rounded-xl border border-stone-200 p-4 sm:grid-cols-2">
      <Field label={`Meta title (${(v.title || '').length}/70)`}><input className="input" maxLength={70} value={v.title || ''} onChange={(e) => set('title', e.target.value)} /></Field>
      <Field label="Canonical URL"><input className="input" value={v.canonicalUrl || ''} onChange={(e) => set('canonicalUrl', e.target.value)} /></Field>
      <Field label={`Meta description (${(v.description || '').length}/170)`} className="sm:col-span-2"><textarea rows={2} maxLength={170} className="input" value={v.description || ''} onChange={(e) => set('description', e.target.value)} /></Field>
      <Field label="Keywords" className="sm:col-span-2"><TagsInput value={v.keywords || []} onChange={(x) => set('keywords', x)} /></Field>
      <Field label="OG title"><input className="input" value={v.ogTitle || ''} onChange={(e) => set('ogTitle', e.target.value)} /></Field>
      <Field label="OG image URL"><input className="input" value={v.ogImage || ''} onChange={(e) => set('ogImage', e.target.value)} /></Field>
      <div className="flex gap-6 sm:col-span-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(v.noIndex)} onChange={(e) => set('noIndex', e.target.checked)} />noindex</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(v.noFollow)} onChange={(e) => set('noFollow', e.target.checked)} />nofollow</label>
      </div>
    </div>
  );
}

export function KeyValue({ value, onChange }) {
  const rows = Object.entries(value || {});
  const write = (r) => onChange(Object.fromEntries(r.filter(([k]) => k !== '' || true)));
  return (
    <div className="space-y-2">
      {rows.map(([k, v], i) => (
        <div key={i} className="flex gap-2">
          <input className="input" placeholder="Key (e.g. Origin)" value={k} onChange={(e) => { const r = [...rows]; r[i] = [e.target.value, v]; write(r); }} />
          <input className="input" placeholder="Value" value={v ?? ''} onChange={(e) => { const r = [...rows]; r[i] = [k, e.target.value]; write(r); }} />
          <button type="button" className="icon-btn" onClick={() => write(rows.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" className="btn-ghost py-1.5" onClick={() => write([...rows, [`key${rows.length + 1}`, '']])}><Plus className="h-4 w-4" />Add attribute</button>
    </div>
  );
}

export function ImagesField({ value = [], onChange, preset = 'product' }) {
  const [adding, setAdding] = useState('');
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {(value || []).map((src, i) => (
          <div key={i} className="group relative aspect-square overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
            {imgSrc(src) ? <img src={imgSrc(src)} alt="" className="h-full w-full object-cover" /> : <span className="block p-2 text-[10px] text-stone-400">{src}</span>}
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="absolute right-1 top-1 hidden rounded-md bg-white/90 p-1 text-red-600 group-hover:block"><Trash2 className="h-3.5 w-3.5" /></button>
            {i === 0 && <span className="absolute bottom-1 left-1 badge bg-brand-700 text-white">Cover</span>}
          </div>
        ))}
      </div>
      <ImageField label="Add image" preset={preset} aspect="aspect-[5/2]" value={adding} onChange={(v) => { if (v) { onChange([...(value || []), v]); setAdding(''); } }} />
    </div>
  );
}

/* ---------- generic field renderer ---------- */

export const toDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const toDateTime = (d) => (d ? new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

export function FieldInput({ f, value, onChange, form, setForm }) {
  const common = { placeholder: f.placeholder, disabled: typeof f.disabled === 'function' ? f.disabled(form) : f.disabled };
  switch (f.type) {
    case 'textarea': return <textarea rows={f.rows || 3} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...common} />;
    case 'html': return <textarea rows={f.rows || 12} className="input font-mono text-xs" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="<p>HTML content…</p>" />;
    case 'number': return <input type="number" step={f.step || 'any'} min={f.min} max={f.max} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} {...common} />;
    case 'money': return <MoneyInput value={value} onChange={onChange} {...common} />;
    case 'select': return (
      <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : (f.numeric ? Number(e.target.value) : e.target.value))} {...common}>
        {!f.required && <option value="">{f.placeholder || '—'}</option>}
        {f.options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o.replace(/_/g, ' ')}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    );
    case 'switch': return <Toggle label={f.switchLabel || ''} hint={f.hint} checked={Boolean(value)} onChange={onChange} />;
    case 'date': return <input type="date" className="input" value={toDate(value)} onChange={(e) => onChange(e.target.value || null)} {...common} />;
    case 'dateString': return <input type="date" className="input" value={value || ''} onChange={(e) => onChange(e.target.value)} {...common} />;
    case 'datetime': return <input type="datetime-local" className="input" value={toDateTime(value)} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)} {...common} />;
    case 'time': return <input type="time" className="input" value={value || ''} onChange={(e) => onChange(e.target.value)} {...common} />;
    case 'tags': return <TagsInput value={value || []} onChange={onChange} pattern={f.pattern} placeholder={f.placeholder} />;
    case 'image': return <ImageField label={f.label} value={value} onChange={onChange} aspect={f.aspect} preset={f.preset} />;
    case 'images': return <ImagesField value={value || []} onChange={onChange} preset={f.preset} />;
    case 'ref': return <RefSelect endpoint={f.endpoint} labelKey={f.labelKey} label={f.labelFn} params={f.params} value={value} onChange={onChange} {...common} />;
    case 'refs': return <RefSelect multiple endpoint={f.endpoint} labelKey={f.labelKey} label={f.labelFn} params={f.params} value={value} onChange={onChange} />;
    case 'location': return <LocationPicker value={value} onChange={onChange} onAddress={f.onAddress && setForm ? (a) => f.onAddress(a, setForm) : undefined} />;
    case 'seo': return <SeoFields value={value} onChange={onChange} />;
    case 'keyvalue': return <KeyValue value={value} onChange={onChange} />;
    case 'custom': return f.render({ value, onChange, form });
    default: return <input type={f.type || 'text'} maxLength={f.maxLength} className="input" value={value ?? ''} onChange={(e) => onChange(f.upper ? e.target.value.toUpperCase() : e.target.value)} {...common} />;
  }
}

export function FormFields({ fields, form, setForm }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.filter((f) => !f.hidden || !f.hidden(form)).map((f) => (
        <Field key={f.name} label={f.type === 'image' || f.type === 'switch' ? null : `${f.label}${f.required ? ' *' : ''}`} hint={f.type === 'switch' ? null : f.hint}
          className={f.full || ['textarea', 'html', 'seo', 'images', 'location', 'keyvalue', 'refs', 'tags'].includes(f.type) ? 'sm:col-span-2' : ''}>
          <FieldInput f={f.type === 'switch' ? { ...f, switchLabel: f.label } : f} value={form[f.name]} form={form} setForm={setForm}
            onChange={(v) => setForm((cur) => { const next = { ...cur, [f.name]: v }; return f.onSet ? f.onSet(v, next) : next; })} />
        </Field>
      ))}
    </div>
  );
}

export const apiRaw = api;
