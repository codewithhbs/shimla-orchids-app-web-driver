import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, KeyRound, Smartphone, Apple, Globe, Server, FlaskConical, CheckCircle2, XCircle, Eye, EyeOff, ExternalLink } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { put, post, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, PageLoader, Field, Toggle, Spinner } from '../components/ui.jsx';
import PointsMap from '../components/PointsMap.jsx';

const summary = (d) => {
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map((x) => (typeof x === 'string' ? x : x.text || x.address)).join(' · ') || 'No results';
  if (d.distanceMeters != null) return `${(d.distanceMeters / 1000).toFixed(1)} km · ${Math.round((d.durationSeconds || 0) / 60)} min (${d.source})`;
  if (d.address) return `${d.address}${d.lat ? ` · ${d.lat}, ${d.lng}` : ''}${d.pincode ? ` · PIN ${d.pincode}` : ''}`;
  return JSON.stringify(d).slice(0, 140);
};

function KeyInput({ icon: Icon, label, hint, value, onChange, placeholder, secret }) {
  const [show, setShow] = useState(!secret);
  return (
    <Field label={label} hint={hint}>
      <div className="relative">
        <Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input type={show ? 'text' : 'password'} autoComplete="off" spellCheck={false} className="input pl-9 pr-10 font-mono text-xs" placeholder={placeholder || 'AIza…'} value={value} onChange={(e) => onChange(e.target.value.trim())} />
        {secret && <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>}
      </div>
    </Field>
  );
}

export default function GoogleMaps() {
  const { can } = useAuth();
  const canWrite = can('settings.write');
  const { data, loading } = useFetch('/maps');
  const [f, setF] = useState(null);
  const [newServerKey, setNewServerKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState(null);
  const [testing, setTesting] = useState(false);
  const [address, setAddress] = useState('Rohini, Delhi');
  const [previewKey, setPreviewKey] = useState('');

  useEffect(() => { if (data) { setF(data); setPreviewKey(data.webKey); } }, [data]);
  if (loading || !f) return <PageLoader />;
  const set = (k, v) => setF({ ...f, [k]: v });

  const save = async (extra = {}) => {
    setBusy(true);
    try {
      const { hasServerKey, serverKey, ...rest } = f;
      const res = await put('/maps', { ...rest, ...(newServerKey ? { serverKey: newServerKey } : {}), ...extra });
      setF(res); setNewServerKey(''); setPreviewKey(res.webKey);
      toast.success('Google Maps settings saved');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const runTest = async () => {
    setTesting(true); setTest(null);
    try { setTest(await post('/maps/test', { address })); } catch (e) { toast.error(errMsg(e)); } finally { setTesting(false); }
  };

  return (
    <>
      <PageHeader title="Google Maps" subtitle="API keys used by the customer app, driver app, admin map and backend geocoding."
        actions={canWrite && <button className="btn-primary" disabled={busy} onClick={() => save()}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />}Save settings</button>} />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="card p-6">
            <Toggle label="Enable Google Maps" hint="Off = app hides map picker and uses pincode entry only" checked={f.enabled} onChange={(v) => set('enabled', v)} />
          </div>

          <div className="card space-y-5 p-6">
            <div className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-brand-700" /><h2 className="font-semibold">Client keys <span className="text-xs font-normal text-stone-500">(sent to apps via /customer/app-config)</span></h2></div>
            <KeyInput icon={Smartphone} label="Android key" hint="Restrict to Android apps: package name + SHA-1. Enable Maps SDK for Android." value={f.androidKey} onChange={(v) => set('androidKey', v)} />
            <KeyInput icon={Apple} label="iOS key" hint="Restrict to iOS apps: bundle ID. Enable Maps SDK for iOS." value={f.iosKey} onChange={(v) => set('iosKey', v)} />
            <KeyInput icon={Globe} label="Web / JavaScript key" hint="Restrict to HTTP referrers (admin + website domains). Enable Maps JavaScript API." value={f.webKey} onChange={(v) => set('webKey', v)} />
          </div>

          <div className="card space-y-4 p-6">
            <div className="flex items-center gap-2"><Server className="h-5 w-5 text-brand-700" /><h2 className="font-semibold">Server key <span className="text-xs font-normal text-stone-500">(never sent to apps)</span></h2></div>
            <p className="text-sm text-stone-500">Used by backend for Geocoding, Reverse geocode, Places autocomplete &amp; Routes distance. Restrict to your VPS IP.</p>
            <div className="flex items-center gap-2 rounded-xl bg-stone-50 px-4 py-3 text-sm">
              {f.hasServerKey ? <><CheckCircle2 className="h-4 w-4 text-brand-600" />Saved: <code className="font-mono text-xs">{f.serverKey}</code></> : <><XCircle className="h-4 w-4 text-red-500" />No server key saved</>}
              {f.hasServerKey && canWrite && <button className="ml-auto text-xs font-semibold text-red-600 hover:underline" onClick={() => save({ clearServerKey: true })}>Remove</button>}
            </div>
            <KeyInput secret icon={KeyRound} label={f.hasServerKey ? 'Replace server key' : 'Server key'} hint="Leave blank to keep the saved key." value={newServerKey} onChange={setNewServerKey} />
          </div>

          <div className="card space-y-4 p-6">
            <h2 className="font-semibold">Map defaults</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Default latitude"><input type="number" step="any" className="input" value={f.defaultLat} onChange={(e) => set('defaultLat', e.target.value)} /></Field>
              <Field label="Default longitude"><input type="number" step="any" className="input" value={f.defaultLng} onChange={(e) => set('defaultLng', e.target.value)} /></Field>
              <Field label="Default zoom"><input type="number" min={1} max={21} className="input" value={f.defaultZoom} onChange={(e) => set('defaultZoom', e.target.value)} /></Field>
              <Field label="Country (ISO-2)" hint="Limits search results, e.g. in"><input className="input" maxLength={2} value={f.country} onChange={(e) => set('country', e.target.value.toLowerCase())} /></Field>
              <Field label="Language"><input className="input" maxLength={10} value={f.language} onChange={(e) => set('language', e.target.value)} /></Field>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card space-y-4 p-6">
            <div className="flex items-center gap-2"><FlaskConical className="h-5 w-5 text-brand-700" /><h2 className="font-semibold">Test server key</h2></div>
            <p className="text-xs text-stone-500">Save first, then test. Backend calls every Google API with the server key.</p>
            <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
            <button className="btn-ghost w-full" disabled={testing || !f.hasServerKey} onClick={runTest}>{testing && <Spinner className="h-4 w-4" />}Test all APIs</button>
            {Array.isArray(test) && (
              <div className="space-y-2">
                {test.map((t) => (
                  <div key={t.api} className={`rounded-xl p-3 text-sm ${t.ok ? 'bg-brand-50 text-brand-900' : 'bg-red-50 text-red-800'}`}>
                    <p className="flex items-center gap-2 font-semibold">{t.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}{t.api}<span className="ml-auto text-xs font-normal opacity-70">{t.ms} ms</span></p>
                    {t.error && <p className="mt-1 break-words text-xs">{t.error}</p>}
                    {t.ok && t.data && <p className="mt-1 break-words text-xs opacity-80">{summary(t.data)}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card space-y-2 p-6">
            <h2 className="font-semibold">Enable in Google Cloud</h2>
            <p className="text-xs text-stone-500">APIs & Services → Library. Restrict each key to its platform.</p>
            <ul className="space-y-1.5 text-sm">
              {[['Maps SDK for Android', 'Android key'], ['Maps SDK for iOS', 'iOS key'], ['Maps JavaScript API', 'Web key (admin/website)'], ['Geocoding API', 'Server key'], ['Places API (New)', 'Server key — autocomplete'], ['Routes API', 'Server key — distance/ETA']].map(([a, k]) => (
                <li key={a} className="flex items-center justify-between gap-2"><span className="font-medium">{a}</span><span className="text-xs text-stone-500">{k}</span></li>
              ))}
            </ul>
            <a href="https://console.cloud.google.com/google/maps-apis/api-list" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">Open console <ExternalLink className="h-3 w-3" /></a>
          </div>

          <div className="card space-y-3 p-6">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Web key preview</h2><span className="text-xs text-stone-400">saved key</span></div>
            {previewKey ? <PointsMap apiKey={previewKey} center={{ lat: Number(data.defaultLat), lng: Number(data.defaultLng) }} zoom={Number(data.defaultZoom)} points={[{ lat: Number(data.defaultLat), lng: Number(data.defaultLng), label: 'Default center' }]} className="h-64" />
              : <p className="rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">Save a Web key to preview the map.</p>}
          </div>

          <a href="https://console.cloud.google.com/google/maps-apis/credentials" target="_blank" rel="noreferrer" className="btn-ghost w-full">Open Google Cloud Console <ExternalLink className="h-4 w-4" /></a>
        </div>
      </div>
    </>
  );
}
