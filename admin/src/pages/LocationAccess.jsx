import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { MapPin, MapPinOff, Ban, Clock, Download, Search, List, Map as MapIcon, Smartphone, Link2, Percent, RotateCcw } from 'lucide-react';
import { useFetch, useDebounce } from '../lib/hooks.js';
import { download, errMsg } from '../api/client.js';
import { dateTime, ago } from '../lib/format.js';
import { PageHeader, StatCard, Pagination, Empty, Spinner, Drawer, PageLoader } from '../components/ui.jsx';
import PointsMap from '../components/PointsMap.jsx';

export const STATUS = {
  granted: { label: 'Allowed', cls: 'bg-brand-100 text-brand-800', icon: MapPin },
  skipped: { label: 'Not now', cls: 'bg-amber-100 text-amber-800', icon: Clock },
  denied: { label: 'Denied', cls: 'bg-red-100 text-red-700', icon: MapPinOff },
  blocked: { label: 'Blocked', cls: 'bg-stone-200 text-stone-700', icon: Ban },
};
const SOURCES = ['onboarding', 'select_location', 'settings', 'checkout', 'home'];
const nice = (s) => s?.replace(/_/g, ' ');
const PLATFORM = { android: 'Android', ios: 'iOS', web: 'Web', unknown: 'Unknown' };
export const StatusBadge = ({ s }) => { const v = STATUS[s] || STATUS.denied; return <span className={`badge ${v.cls}`}><v.icon className="h-3 w-3" />{v.label}</span>; };

const init = { status: '', platform: '', source: '', linked: '', from: '', to: '' };

export default function LocationAccess() {
  const [filters, setFilters] = useState(init);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [view, setView] = useState('list');
  const [openId, setOpenId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const search = useDebounce(q);

  const params = useMemo(() => Object.fromEntries(Object.entries({ ...filters, q: search }).filter(([, v]) => v)), [filters, search]);
  const stats = useFetch('/location-consents/stats', { from: filters.from, to: filters.to });
  const list = useFetch(view === 'list' ? '/location-consents' : null, { ...params, page, limit: 20 });
  const points = useFetch(view === 'map' ? '/location-consents/points' : null, params);
  const maps = useFetch(view === 'map' ? '/maps' : null);
  const detail = useFetch(openId ? `/location-consents/${openId}` : null);

  const set = (k, v) => { setFilters({ ...filters, [k]: v }); setPage(1); };
  const s = stats.data;
  const platforms = useMemo(() => {
    const out = {};
    for (const r of s?.byPlatform || []) { out[r.platform] = out[r.platform] || { total: 0, granted: 0 }; out[r.platform].total += r.count; if (r.status === 'granted') out[r.platform].granted += r.count; }
    return Object.entries(out);
  }, [s]);
  const mapPoints = useMemo(() => (points.data || []).map((p) => ({ lat: p.lat, lng: p.lng, label: `${p.user?.name || 'Guest'} ${p.user?.mobile || ''}<br/>${[p.area, p.city, p.pincode].filter(Boolean).join(', ')}` })), [points.data]);

  const exportCsv = async () => {
    setExporting(true);
    try { await download('/location-consents/export', params, `location-access-${new Date().toISOString().slice(0, 10)}.csv`); }
    catch (e) { toast.error(errMsg(e)); } finally { setExporting(false); }
  };

  return (
    <>
      <PageHeader title="Location Access" subtitle="Which app users allowed location and who tapped Not Now — one row per install, linked to the customer after login."
        actions={<button className="btn-ghost" onClick={exportCsv} disabled={exporting}>{exporting ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />}Export CSV</button>} />

      {s ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Allowed" value={s.granted} icon={MapPin} />
          <StatCard label="Not now" value={s.skipped} icon={Clock} tone="amber" />
          <StatCard label="Denied / blocked" value={s.denied + s.blocked} icon={MapPinOff} tone="red" />
          <StatCard label="Grant rate" value={`${s.grantRate}%`} icon={Percent} tone="sky" sub={`${s.total} installs`} />
          <StatCard label="Linked to customer" value={s.linked} icon={Link2} tone="stone" sub={`${s.customers} customers total`} />
        </div>
      ) : <PageLoader />}

      {platforms.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {platforms.map(([p, v]) => (
            <div key={p} className="card flex items-center gap-3 px-4 py-2.5 text-sm">
              <Smartphone className="h-4 w-4 text-stone-400" /><span className="font-semibold">{PLATFORM[p] || p}</span>
              <span className="text-stone-500">{v.granted}/{v.total} allowed</span>
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-stone-100"><span className="block h-full bg-brand-600" style={{ width: `${v.total ? (v.granted / v.total) * 100 : 0}%` }} /></span>
            </div>
          ))}
        </div>
      )}

      <div className="card mt-6">
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-4">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input className="input pl-9" placeholder="Search name, mobile, pincode, area, device…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
          <select className="input w-auto" value={filters.status} onChange={(e) => set('status', e.target.value)}>
            <option value="">All status</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select className="input w-auto" value={filters.platform} onChange={(e) => set('platform', e.target.value)}>
            <option value="">All platforms</option><option value="android">Android</option><option value="ios">iOS</option><option value="web">Web</option>
          </select>
          <select className="input w-auto" value={filters.source} onChange={(e) => set('source', e.target.value)}>
            <option value="">All screens</option>{SOURCES.map((x) => <option key={x} value={x} className="capitalize">{nice(x)}</option>)}
          </select>
          <select className="input w-auto" value={filters.linked} onChange={(e) => set('linked', e.target.value)}>
            <option value="">Guest + logged in</option><option value="yes">Logged in only</option><option value="no">Guests only</option>
          </select>
          <input type="date" className="input w-auto" value={filters.from} onChange={(e) => set('from', e.target.value)} title="From" />
          <input type="date" className="input w-auto" value={filters.to} onChange={(e) => set('to', e.target.value)} title="To" />
          {(Object.values(filters).some(Boolean) || q) && <button className="btn-ghost" onClick={() => { setFilters(init); setQ(''); setPage(1); }}><RotateCcw className="h-4 w-4" />Reset</button>}
          <div className="ml-auto flex rounded-xl border border-stone-200 p-0.5">
            <button onClick={() => setView('list')} className={`rounded-lg px-3 py-1.5 ${view === 'list' ? 'bg-brand-700 text-white' : 'text-stone-500'}`}><List className="h-4 w-4" /></button>
            <button onClick={() => setView('map')} className={`rounded-lg px-3 py-1.5 ${view === 'map' ? 'bg-brand-700 text-white' : 'text-stone-500'}`}><MapIcon className="h-4 w-4" /></button>
          </div>
        </div>

        {view === 'list' ? (
          list.loading && !list.data ? <PageLoader /> : !list.data?.length ? <Empty text="No records for these filters" /> : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wide text-stone-500">
                    <tr><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Screen</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Device</th><th className="px-5 py-3">Updated</th></tr>
                  </thead>
                  <tbody className={`divide-y divide-stone-100 ${list.loading ? 'opacity-50' : ''}`}>
                    {list.data.map((r) => (
                      <tr key={r._id} onClick={() => setOpenId(r._id)} className="cursor-pointer hover:bg-stone-50">
                        <td className="px-5 py-3">{r.user ? <><p className="font-semibold">{r.user.name || 'Unnamed'}</p><p className="text-xs text-stone-500">+91 {r.user.mobile}</p></> : <span className="badge bg-stone-100 text-stone-500">Guest (not logged in)</span>}</td>
                        <td className="px-5 py-3"><StatusBadge s={r.status} />{r.status === 'granted' && r.precise === false && <span className="ml-1 text-xs text-stone-400">approx.</span>}</td>
                        <td className="px-5 py-3 capitalize text-stone-600">{nice(r.source)}</td>
                        <td className="px-5 py-3 text-stone-600">{[r.area, r.city].filter(Boolean).join(', ') || '—'}{r.pincode && <span className="block text-xs text-stone-400">{r.pincode}</span>}</td>
                        <td className="px-5 py-3 text-stone-600"><span>{PLATFORM[r.platform] || '—'}</span>{r.appVersion && <span className="block text-xs text-stone-400">v{r.appVersion}</span>}</td>
                        <td className="px-5 py-3 text-stone-500" title={dateTime(r.updatedAt)}>{ago(r.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={list.meta} onPage={setPage} />
            </>
          )
        ) : (
          <div className="p-4">
            {maps.data && !maps.data.webKey ? (
              <Empty text="Add a Web / JavaScript key in Settings → Google Maps to see the map." />
            ) : maps.data && (
              <>
                <p className="mb-3 text-sm text-stone-500">{mapPoints.length} customers who allowed location (latest 2000).</p>
                <PointsMap apiKey={maps.data.webKey} center={{ lat: maps.data.defaultLat, lng: maps.data.defaultLng }} zoom={maps.data.defaultZoom - 3} points={mapPoints} className="h-[520px]" />
              </>
            )}
          </div>
        )}
      </div>

      <Drawer open={Boolean(openId)} onClose={() => setOpenId(null)} title="Location access detail">
        {!detail.data || detail.data._id !== openId ? <PageLoader /> : <Detail d={detail.data} />}
      </Drawer>
    </>
  );
}

function Row({ k, v }) {
  return <div className="flex justify-between gap-4 py-2 text-sm"><span className="text-stone-500">{k}</span><span className="text-right font-medium">{v ?? '—'}</span></div>;
}

function Detail({ d }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><StatusBadge s={d.status} /><span className="text-xs text-stone-400">{dateTime(d.updatedAt)}</span></div>
      <section>
        <h4 className="label">Customer</h4>
        {d.user ? <div className="divide-y divide-stone-100"><Row k="Name" v={d.user.name} /><Row k="Mobile" v={`+91 ${d.user.mobile}`} /><Row k="Email" v={d.user.email} /></div>
          : <p className="text-sm text-stone-500">Guest — not logged in yet on this device.</p>}
      </section>
      <section>
        <h4 className="label">Location</h4>
        <div className="divide-y divide-stone-100">
          <Row k="Area" v={d.area} /><Row k="City" v={d.city} /><Row k="Pincode" v={d.pincode} />
          <Row k="Precise" v={d.precise == null ? '—' : d.precise ? 'Yes' : 'Approximate'} />
          <Row k="Coordinates" v={d.lat != null ? <a className="text-brand-700 hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${d.lat},${d.lng}`}>{d.lat.toFixed(5)}, {d.lng.toFixed(5)}</a> : null} />
          <Row k="First allowed" v={d.grantedAt ? dateTime(d.grantedAt) : null} />
        </div>
      </section>
      <section>
        <h4 className="label">Device</h4>
        <div className="divide-y divide-stone-100">
          <Row k="Platform" v={PLATFORM[d.platform]} /><Row k="App version" v={d.appVersion} /><Row k="OS" v={d.osVersion} /><Row k="Model" v={d.deviceModel} />
          <Row k="Device ID" v={<code className="text-xs">{d.deviceId}</code>} /><Row k="First seen" v={dateTime(d.createdAt)} />
        </div>
      </section>
      <section>
        <h4 className="label">History</h4>
        <ol className="relative ml-2 border-l-2 border-stone-100">
          {[...(d.history || [])].reverse().map((h, i) => (
            <li key={i} className="mb-4 ml-4">
              <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand-500" />
              <StatusBadge s={h.status} /> <span className="text-xs capitalize text-stone-500">on {nice(h.source)}</span>
              <p className="text-xs text-stone-400">{dateTime(h.at)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
