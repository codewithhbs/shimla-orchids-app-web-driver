import { useState } from 'react';
import toast from 'react-hot-toast';
import { Trash2, Undo2, Rocket } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { patch, del, errMsg } from '../api/client.js';
import { PageHeader, PageLoader, Empty, Pagination, Confirm, Modal, Field, Toggle, Spinner } from '../components/ui.jsx';
import { Badge, When } from '../components/cells.jsx';

// Customer app OTA releases (expo-updates). Publishing happens from app-mobile: `npm run ota:publish`.
export default function AppUpdates() {
  const [q, setQ] = useState({ page: 1, app: '', platform: '', channel: '' });
  const list = useFetch('/ota/releases', q);
  const [edit, setEdit] = useState(null);
  const [pull, setPull] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); list.reload(); return true; } catch (e) { toast.error(errMsg(e)); return false; } finally { setBusy(false); }
  };
  const save = () => run(() => patch(`/ota/releases/${edit._id}`, { mandatory: edit.mandatory, rolloutPercent: Number(edit.rolloutPercent), notes: edit.notes || '' }), 'Release updated').then((x) => x && setEdit(null));
  const doPull = () => run(async () => {
    const r = await patch(`/ota/releases/${pull._id}`, { isActive: false });
    if (r?.republished) toast('Previous release republished — devices roll back on next launch', { icon: '↩️' });
    else toast('No older release: devices fall back to the store bundle', { icon: '↩️' });
  }, 'Release pulled').then(() => setPull(null));
  const doRemove = () => run(() => del(`/ota/releases/${removing._id}`), 'Deleted').then(() => setRemoving(null));

  return (
    <>
      <PageHeader title="App Updates (OTA)" subtitle="JS/asset updates for the customer app via expo-updates. Native changes still need a store build (new app version = new runtime)." />
      <div className="card mb-4 flex flex-wrap gap-3 p-4">
        <select className="input w-40" value={q.app} onChange={(e) => setQ({ ...q, page: 1, app: e.target.value })}><option value="">All apps</option><option value="customer">Customer app</option><option value="driver">Driver app</option></select>
        <select className="input w-40" value={q.platform} onChange={(e) => setQ({ ...q, page: 1, platform: e.target.value })}><option value="">All platforms</option><option value="android">Android</option><option value="ios">iOS</option></select>
        <select className="input w-40" value={q.channel} onChange={(e) => setQ({ ...q, page: 1, channel: e.target.value })}><option value="">All channels</option><option value="production">Production</option><option value="staging">Staging</option></select>
      </div>
      {list.loading && !list.data ? <PageLoader /> : !list.data?.length ? <div className="card"><Empty text="No releases yet. Run `npm run ota:publish` in app-mobile."><Rocket className="mx-auto mt-2 h-6 w-6 text-stone-300" /></Empty></div> : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-stone-100 text-left text-xs uppercase text-stone-500"><th className="td">Release</th><th className="td">Target</th><th className="td">Rollout</th><th className="td">Checks / Downloads</th><th className="td">Published</th><th className="td" /></tr></thead>
            <tbody>
              {list.data.map((r) => (
                <tr key={r._id} className="border-b border-stone-100 last:border-0">
                  <td className="td">
                    <p className="font-mono text-xs font-semibold">{r.updateId.slice(0, 8)}</p>
                    <p className="line-clamp-1 max-w-xs text-xs text-stone-500">{r.message || r.notes || '—'}</p>
                  </td>
                  <td className="td"><div className="flex flex-wrap gap-1"><Badge tone={r.app === 'driver' ? 'violet' : 'green'}>{r.app || 'customer'}</Badge><Badge tone={r.platform === 'ios' ? 'sky' : 'green'}>{r.platform}</Badge><Badge tone={r.channel === 'production' ? 'amber' : 'stone'}>{r.channel}</Badge><Badge>v{r.runtimeVersion}</Badge></div></td>
                  <td className="td"><div className="flex flex-wrap gap-1">{r.isActive ? <Badge tone="green">{r.rolloutPercent}%</Badge> : <Badge tone="red">Pulled</Badge>}{r.mandatory && <Badge tone="red">Mandatory</Badge>}{r.rollbackOf && <Badge tone="sky">Rollback</Badge>}</div></td>
                  <td className="td tabular-nums">{r.stats?.checks || 0} / {r.stats?.served || 0}</td>
                  <td className="td"><When v={r.createdAt} /></td>
                  <td className="td text-right">
                    <div className="flex justify-end gap-1">
                      {r.isActive && <button className="btn-ghost text-xs" onClick={() => setEdit({ ...r })}>Edit</button>}
                      {r.isActive && <button className="icon-btn hover:text-amber-600" title="Pull / roll back" onClick={() => setPull(r)}><Undo2 className="h-4 w-4" /></button>}
                      {!r.isActive && <button className="icon-btn hover:text-red-600" onClick={() => setRemoving(r)}><Trash2 className="h-4 w-4" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination meta={list.meta} onPage={(page) => setQ({ ...q, page })} />
        </div>
      )}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title="Edit release"
        footer={<><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={save}>{busy && <Spinner className="h-4 w-4 text-white" />}Save</button></>}>
        {edit && (
          <div className="space-y-4">
            <Field label={`Rollout ${edit.rolloutPercent}%`} hint="Share of devices that receive this update. Same device always stays in the same bucket."><input type="range" min="0" max="100" step="5" className="w-full accent-brand-600" value={edit.rolloutPercent} onChange={(e) => setEdit({ ...edit, rolloutPercent: e.target.value })} /></Field>
            <Toggle checked={edit.mandatory} onChange={(v) => setEdit({ ...edit, mandatory: v })} label="Mandatory" hint="App restarts into this update as soon as it is downloaded (with a short notice)." />
            <Field label="Release notes (shown in app)"><textarea className="input min-h-24" value={edit.notes || ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
          </div>
        )}
      </Modal>
      <Confirm open={Boolean(pull)} onClose={() => setPull(null)} onConfirm={doPull} busy={busy} title="Pull this release?" confirmText="Pull release" text="Devices stop receiving it. If it is the latest, the previous release is republished (or devices fall back to the store bundle)." />
      <Confirm open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={doRemove} busy={busy} title="Delete release?" text="Removes the record and its files (unless used by a rollback copy)." />
    </>
  );
}
