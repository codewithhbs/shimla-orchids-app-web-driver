'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { LocateFixed, MapPin, AlertTriangle } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { get } from '@/lib/api';
import { img } from '@/lib/format';
import { Modal, Spinner } from './ui';
import AddressSearch from './AddressSearch';

const labelOf = (a, fallback) => [a?.area, a?.city].filter(Boolean).join(', ') || a?.address?.split(',').slice(0, 2).join(',') || fallback;

export default function LocationModal() {
  const { site, locOpen, setLocOpen, location, setLocation, logConsent } = useApp();
  const cfg = site.location || {};
  const [busy, setBusy] = useState(null);
  const [pin, setPin] = useState('');
  const [nope, setNope] = useState(null);
  const mapsOn = site.maps?.enabled;

  const apply = (r, label, extra = {}) => {
    const loc = {
      label, pincode: r.address?.pincode || extra.pincode, lat: r.lat, lng: r.lng, serviceable: r.serviceable,
      store: r.store?.id, storeName: r.store?.name, deliveryCharge: r.deliveryCharge, freeDeliveryAbove: r.freeDeliveryAbove, minOrder: r.minOrder,
    };
    if (!r.serviceable) { setNope(loc); return; }
    setLocation(loc); setNope(null); setLocOpen(false);
    toast.success(`Delivering to ${label}`);
  };

  const useGps = () => {
    if (!('geolocation' in navigator)) return toast.error('Location not supported in this browser');
    setBusy('gps');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      try {
        const r = mapsOn ? await get('/maps/locate', { lat, lng }) : { ...(await get('/serviceability', { lat, lng })), lat, lng };
        const a = r.address || {};
        logConsent('granted', { precise: accuracy < 200, lat, lng, ...(a.pincode && { pincode: a.pincode }), ...(a.area && { area: a.area.slice(0, 120) }), ...(a.city && { city: a.city.slice(0, 80) }) });
        apply(r, labelOf(a, 'Current location'));
      } catch (e) { toast.error(e.message); } finally { setBusy(null); }
    }, (err) => {
      setBusy(null);
      logConsent(err.code === 1 ? 'denied' : 'skipped');
      toast.error(err.code === 1 ? 'Location permission denied. Search your area or enter pincode instead.' : 'Could not get your location');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };

  const byPin = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) return toast.error('Enter 6 digit pincode');
    setBusy('pin');
    try { const r = await get('/serviceability', { pincode: pin }); apply({ ...r, address: { pincode: pin } }, `Pincode ${pin}`, { pincode: pin }); }
    catch (err) { toast.error(err.message); } finally { setBusy(null); }
  };

  const byPlace = async ({ lat, lng, address }) => {
    setBusy('search');
    try { const r = await get('/maps/locate', { lat, lng }); apply({ ...r, address: { ...r.address, ...address } }, labelOf(address, address.name)); }
    catch (err) { toast.error(err.message); } finally { setBusy(null); }
  };

  const skip = () => {
    if (!location) { logConsent('skipped'); setLocation({ skipped: true }); }
    setLocOpen(false);
  };

  return (
    <Modal open={locOpen} onClose={skip} hideClose={cfg.required && !location?.serviceable}>
      <div className="text-center">
        {img(cfg.image) ? <img src={img(cfg.image)} alt="" className="mx-auto mb-3 h-36 w-auto object-contain" /> : <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-brand-50"><MapPin className="h-10 w-10 text-apple" /></div>}
        <h2 className="text-2xl font-extrabold text-stone-900">{cfg.title || 'Allow Location Access'}</h2>
        <p className="mt-1 text-sm text-stone-500">{cfg.subtitle}</p>
      </div>

      {nope && (
        <div className="mt-5 flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div><p className="font-semibold">We don&apos;t deliver to {nope.label} yet</p><p className="mt-0.5">Try another address or pincode. You can still browse products.</p>
            <button className="mt-2 font-semibold underline" onClick={() => { setLocation({ ...nope }); setNope(null); setLocOpen(false); }}>Browse anyway</button></div>
        </div>
      )}

      <button onClick={useGps} disabled={Boolean(busy)} className="btn-primary mt-6 w-full py-3">{busy === 'gps' ? <Spinner className="h-4 w-4" /> : <LocateFixed className="h-5 w-5" />}{cfg.allowText || 'Use my current location'}</button>

      <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase text-stone-400"><span className="h-px flex-1 bg-stone-200" />or<span className="h-px flex-1 bg-stone-200" /></div>
      {mapsOn && <div className="mb-3"><AddressSearch onPick={byPlace} /></div>}
      <form onSubmit={byPin} className="flex gap-2">
        <input inputMode="numeric" maxLength={6} className="input" placeholder="Enter pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
        <button className="btn-outline shrink-0" disabled={Boolean(busy)}>{busy === 'pin' ? <Spinner className="h-4 w-4" /> : 'Check'}</button>
      </form>
      {cfg.note && <p className="mt-4 text-center text-xs text-stone-400">{cfg.note}</p>}
      {!(cfg.required && !location?.serviceable) && <button onClick={skip} className="mt-3 w-full py-2 text-sm font-semibold text-stone-500 hover:text-stone-800">{cfg.skipText || 'Not now'}</button>}
    </Modal>
  );
}
