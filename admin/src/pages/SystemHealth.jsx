import { useState } from 'react';
import toast from 'react-hot-toast';
import { Trash2, RefreshCw, Database, Globe, Smartphone, Server, RotateCcw, ExternalLink, Clock } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { post, errMsg, API_URL } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, PageLoader, Spinner, Confirm } from '../components/ui.jsx';

const COLS = [['waiting', 'Waiting'], ['prioritized', 'Priority'], ['active', 'Running'], ['delayed', 'Scheduled'], ['failed', 'Failed'], ['completed', 'Done']];
const every = (ms) => (ms >= 3600000 ? `every ${ms / 3600000} h` : `every ${Math.round(ms / 60000)} min`);
const bullBoard = (() => { try { return `${new URL(API_URL).origin}/admin/queues`; } catch { return null; } })();

function Result({ r }) {
  const rows = [
    [Database, 'Redis cache', `${r.deleted} keys removed`, true],
    [Server, 'API servers + workers', `${r.processes} process${r.processes === 1 ? '' : 'es'} reset`, r.processes > 0],
    [Globe, 'Website', r.website.ok ? 'Pages refreshed' : (r.website.skipped || r.website.error || `HTTP ${r.website.status}`), r.website.ok],
    [Smartphone, 'Open apps + admin', 'Told to refetch', true],
  ];
  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      {rows.map(([I, l, t, good]) => (
        <div key={l} className="flex items-center gap-3 rounded-xl border border-stone-200 p-3">
          <I className={`h-4 w-4 ${good ? 'text-brand-700' : 'text-amber-600'}`} />
          <div className="min-w-0"><p className="text-sm font-medium">{l}</p><p className="truncate text-xs text-stone-500" title={t}>{t}</p></div>
        </div>
      ))}
    </div>
  );
}

export default function SystemHealth() {
  const { can } = useAuth();
  const canWrite = can('settings.write');
  const cache = useFetch('/system/cache');
  const queues = useFetch('/system/queues');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);
  if (cache.loading && !cache.data) return <PageLoader />;

  const clear = async () => {
    setBusy('clear');
    try { const r = await post('/system/cache/clear'); setResult(r); toast.success('All caches cleared'); cache.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); setConfirm(false); }
  };
  const retry = async (name) => {
    setBusy(name);
    try { await post(`/system/queues/${name}/retry`); toast.success(`Retrying failed ${name} jobs`); queues.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const keys = cache.data || {};
  const total = Object.values(keys).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader title="Cache & Background Jobs" subtitle="Clear cached data everywhere, and watch the BullMQ queues that send notifications, emails, SMS and invoices."
        actions={<button className="btn-ghost" onClick={() => { cache.reload(); queues.reload(); }}><RefreshCw className="h-4 w-4" />Refresh</button>} />

      <div className="card mb-6 p-6">
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-red-50 text-red-600"><Trash2 className="h-5 w-5" /></span>
          <div className="min-w-[240px] flex-1">
            <p className="font-semibold">Clear all cache</p>
            <p className="text-sm text-stone-500">Use after changing prices, products, banners, settings or CMS if something still shows old data. Clears Redis caches ({total} keys now), every server's memory cache, the website pages, and makes open apps refetch.</p>
            <p className="mt-1 text-xs text-stone-400">Safe: logins, OTPs, carts, orders and queued jobs are not touched. First requests after clearing are a little slower.</p>
          </div>
          {canWrite && <button className="btn bg-red-600 text-white hover:bg-red-700" disabled={!!busy} onClick={() => setConfirm(true)}>{busy === 'clear' ? <Spinner className="h-4 w-4 text-white" /> : <Trash2 className="h-4 w-4" />}Clear all cache</button>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {Object.entries(keys).map(([p, n]) => <span key={p} className="rounded-full bg-stone-100 px-3 py-1 font-mono">{p} · {n}</span>)}
        </div>
        {result && <Result r={result} />}
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <div><p className="font-semibold">Queues (BullMQ)</p><p className="text-xs text-stone-500">Heavy work never runs inside an API request: it is queued and done by the worker process.</p></div>
          {queues.data?.bullBoard && bullBoard && <a className="btn-ghost" href={bullBoard} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Bull Board</a>}
        </div>
        {!queues.data ? <div className="p-6"><Spinner className="h-5 w-5" /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
                <tr><th className="px-6 py-3">Queue</th>{COLS.map(([, l]) => <th key={l} className="px-3 py-3 text-right">{l}</th>)}<th className="px-6 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {queues.data.queues.map((q) => (
                  <tr key={q.name} className="align-top">
                    <td className="px-6 py-3">
                      <p className="font-medium capitalize">{q.name}</p>
                      <p className="text-xs text-stone-500">{q.info}</p>
                      {q.schedules.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {q.schedules.map((s) => <span key={s.key} className="inline-flex items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-[11px] text-brand-800"><Clock className="h-3 w-3" />{s.key} · {s.every ? every(s.every) : s.pattern}</span>)}
                        </div>
                      )}
                    </td>
                    {COLS.map(([k]) => <td key={k} className={`px-3 py-3 text-right tabular-nums ${k === 'failed' && q.counts.failed ? 'font-semibold text-red-600' : ''}`}>{q.counts[k] ?? 0}</td>)}
                    <td className="px-6 py-3 text-right">
                      {canWrite && q.counts.failed > 0 && <button className="btn-ghost !py-1 text-xs" disabled={!!busy} onClick={() => retry(q.name)}>{busy === q.name ? <Spinner className="h-3 w-3" /> : <RotateCcw className="h-3 w-3" />}Retry failed</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Confirm open={confirm} onClose={() => setConfirm(false)} onConfirm={clear} confirmText="Clear cache" title="Clear all cache?" text="Every cached page and setting is rebuilt from the database. Nothing is deleted from the database." />
    </>
  );
}
