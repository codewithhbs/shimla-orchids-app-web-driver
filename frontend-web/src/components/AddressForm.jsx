'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { LocateFixed } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { get, post, patch } from '@/lib/api';
import { Field, Spinner } from './ui';
import AddressSearch from './AddressSearch';

const EMPTY = { label: 'Home', name: '', mobile: '', line1: '', landmark: '', city: '', state: '', pincode: '', isDefault: false };

export default function AddressForm({ initial, onSaved, onCancel }) {
  const { user, site } = useApp();
  const [f, setF] = useState(() => ({ ...EMPTY, name: user?.name || '', mobile: user?.mobile || '', ...(initial || {}), ...(initial?.location && { lat: initial.location.coordinates[1], lng: initial.location.coordinates[0] }) }));
  const [busy, setBusy] = useState(false);
  const [gps, setGps] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });

  const fill = (lat, lng, a = {}) => setF((x) => ({
    ...x, lat, lng,
    line1: x.line1 || [a.line1, a.area].filter(Boolean).join(', ') || a.address?.split(',').slice(0, 3).join(',') || '',
    city: a.city || x.city, state: a.state || x.state, pincode: a.pincode || x.pincode,
  }));
  const locate = () => {
    if (!navigator.geolocation) return;
    setGps(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try { const r = await get('/maps/locate', { lat: coords.latitude, lng: coords.longitude }); fill(coords.latitude, coords.longitude, r.address || {}); if (!r.serviceable) toast.error('We may not deliver to this location yet'); }
      catch { fill(coords.latitude, coords.longitude); } finally { setGps(false); }
    }, () => { setGps(false); toast.error('Location permission denied'); }, { enableHighAccuracy: true, timeout: 15000 });
  };

  const save = async (e) => {
    e.preventDefault();
    if (!/^[6-9]\d{9}$/.test(f.mobile)) return toast.error('Enter a valid mobile number');
    if (!/^\d{6}$/.test(f.pincode)) return toast.error('Enter a valid pincode');
    setBusy(true);
    const body = { label: f.label, name: f.name, mobile: f.mobile, line1: f.line1, landmark: f.landmark || undefined, city: f.city, state: f.state, pincode: f.pincode, isDefault: f.isDefault, ...(f.lat != null && { lat: Number(f.lat), lng: Number(f.lng) }) };
    try { const a = f._id ? await patch(`/addresses/${f._id}`, body) : await post('/addresses', body); toast.success('Address saved'); onSaved?.(a); }
    catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {site.maps?.enabled && (
        <div className="space-y-2 rounded-2xl bg-brand-50/60 p-3">
          <AddressSearch onPick={({ lat, lng, address }) => fill(lat, lng, address)} placeholder="Search your society / street / area" />
          <button type="button" onClick={locate} className="flex items-center gap-2 text-sm font-semibold text-brand-700">{gps ? <Spinner className="h-4 w-4" /> : <LocateFixed className="h-4 w-4" />}Use my current location</button>
          {f.lat != null && <p className="text-xs text-brand-700">📍 Location pinned ({Number(f.lat).toFixed(4)}, {Number(f.lng).toFixed(4)})</p>}
        </div>
      )}
      <div className="flex gap-2">{['Home', 'Work', 'Other'].map((l) => <button type="button" key={l} onClick={() => setF({ ...f, label: l })} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${f.label === l ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-600'}`}>{l}</button>)}</div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name"><input required className="input" value={f.name} onChange={set('name')} /></Field>
        <Field label="Mobile"><input required inputMode="numeric" maxLength={10} className="input" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="House / flat, building, street, area" className="sm:col-span-2"><input required minLength={3} className="input" value={f.line1} onChange={set('line1')} /></Field>
        <Field label="Landmark (optional)" className="sm:col-span-2"><input className="input" value={f.landmark} onChange={set('landmark')} /></Field>
        <Field label="Pincode"><input required inputMode="numeric" maxLength={6} className="input" value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="City"><input required className="input" value={f.city} onChange={set('city')} /></Field>
        <Field label="State" className="sm:col-span-2"><input required className="input" value={f.state} onChange={set('state')} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isDefault} onChange={(e) => setF({ ...f, isDefault: e.target.checked })} className="h-4 w-4 accent-brand-700" />Make this my default address</label>
      <div className="flex gap-3 pt-2">{onCancel && <button type="button" className="btn-outline flex-1" onClick={onCancel}>Cancel</button>}<button className="btn-primary flex-1" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}Save address</button></div>
    </form>
  );
}
