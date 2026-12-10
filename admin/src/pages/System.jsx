import { useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Copy, Upload, Search, Bell, CheckCheck } from 'lucide-react';
import { useFetch, useDebounce } from '../lib/hooks.js';
import { put, del, patch, post, uploadImage, errMsg } from '../api/client.js';
import { kb } from '../lib/imagePresets.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, PageLoader, Modal, Confirm, Field, Toggle, Spinner, Empty, Pagination, Drawer } from '../components/ui.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { Badge, When, Person } from '../components/cells.jsx';
import { ago, imgSrc } from '../lib/format.js';

const GROUPS = ['general', 'contact', 'social', 'seo', 'order', 'delivery', 'payment', 'app'];
const HIDDEN = /^(maps\.|onboarding\.)/;
const typeOf = (v) => (typeof v === 'boolean' ? 'boolean' : typeof v === 'number' ? 'number' : v && typeof v === 'object' ? 'json' : 'string');
const show = (v) => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : typeof v === 'object' ? JSON.stringify(v) : String(v));

/* ---------------- Settings ---------------- */
export function Settings() {
  const { can } = useAuth();
  const list = useFetch('/settings');
  const [form, setForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const write = can('settings.write');
  const grouped = useMemo(() => {
    const g = {};
    for (const r of (list.data || []).filter((x) => !HIDDEN.test(x.key))) (g[r.group] ||= []).push(r);
    return g;
  }, [list.data]);

  const open = (r) => setForm(r
    ? { _id: r._id, key: r.key, group: r.group, store: r.store || null, isPublic: r.isPublic, type: typeOf(r.value), raw: typeOf(r.value) === 'json' ? JSON.stringify(r.value, null, 2) : r.value }
    : { key: '', group: 'general', store: null, isPublic: false, type: 'string', raw: '' });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async () => {
    let value = form.raw;
    if (form.type === 'number') value = Number(form.raw);
    if (form.type === 'boolean') value = Boolean(form.raw);
    if (form.type === 'json') { try { value = JSON.parse(form.raw); } catch { return toast.error('Invalid JSON'); } }
    if (form.type === 'string') value = String(form.raw ?? '');
    setBusy(true);
    try { await put('/settings', { key: form.key, group: form.group, value, store: form.store, isPublic: form.isPublic }); toast.success('Saved'); setForm(null); list.reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await del(`/settings/${removing._id}`); toast.success('Deleted'); setRemoving(null); list.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Store-wide config: contact, delivery, order rules, payment, social links. Google Maps & onboarding have their own pages."
        actions={write && <button className="btn-primary" onClick={() => open(null)}><Plus className="h-4 w-4" />Add setting</button>} />
      {list.loading && !list.data ? <PageLoader /> : !Object.keys(grouped).length ? <div className="card"><Empty text="No settings yet" /></div> : (
        <div className="space-y-6">
          {GROUPS.filter((g) => grouped[g]).map((g) => (
            <div key={g} className="card overflow-hidden">
              <div className="border-b border-stone-100 bg-stone-50/60 px-5 py-3"><h3 className="text-sm font-bold uppercase tracking-wide text-stone-600">{g}</h3></div>
              <table className="w-full text-sm">
                <tbody>
                  {grouped[g].map((r) => (
                    <tr key={r._id} className="border-b border-stone-100 last:border-0">
                      <td className="td w-1/3 font-mono text-xs font-semibold">{r.key}</td>
                      <td className="td"><span className="line-clamp-2 break-all text-stone-700">{show(r.value)}</span></td>
                      <td className="td w-40">{r.isPublic && <Badge tone="sky">Public</Badge>} {r.store && <Badge>Store</Badge>}</td>
                      <td className="td w-24 text-right">{write && <div className="flex justify-end gap-1"><button className="icon-btn" onClick={() => open(r)}><Pencil className="h-4 w-4" /></button><button className="icon-btn hover:text-red-600" onClick={() => setRemoving(r)}><Trash2 className="h-4 w-4" /></button></div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? 'Edit setting' : 'Add setting'}
        footer={<><button className="btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary" disabled={busy || !form?.key} onClick={save}>{busy && <Spinner className="h-4 w-4 text-white" />}Save</button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Key" hint="lowercase, dots & underscore e.g. min_order_amount"><input className="input font-mono" disabled={Boolean(form._id)} value={form.key} onChange={(e) => set('key', e.target.value.toLowerCase())} /></Field>
            <Field label="Group"><select className="input" value={form.group} onChange={(e) => set('group', e.target.value)}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
            <Field label="Value type"><select className="input" value={form.type} onChange={(e) => { const t = e.target.value; set('type', t); set('raw', t === 'boolean' ? false : t === 'json' ? '{}' : ''); }}>{['string', 'number', 'boolean', 'json'].map((t) => <option key={t}>{t}</option>)}</select></Field>
            <div className="flex items-end pb-2"><Toggle label="Public (sent to app/website)" checked={form.isPublic} onChange={(v) => set('isPublic', v)} /></div>
            <Field label="Value" className="sm:col-span-2">
              {form.type === 'boolean' ? <Toggle label={form.raw ? 'Yes' : 'No'} checked={Boolean(form.raw)} onChange={(v) => set('raw', v)} />
                : form.type === 'json' ? <textarea rows={8} className="input font-mono text-xs" value={form.raw} onChange={(e) => set('raw', e.target.value)} />
                  : form.type === 'number' ? <input type="number" step="any" className="input" value={form.raw} onChange={(e) => set('raw', e.target.value)} />
                    : <textarea rows={2} className="input" value={form.raw} onChange={(e) => set('raw', e.target.value)} />}
            </Field>
            {form.key.includes('amount') || form.key.includes('charge') ? <p className="text-xs text-amber-700 sm:col-span-2">Money values are stored in paise (₹1 = 100).</p> : null}
          </div>
        )}
      </Modal>
      <Confirm open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={remove} busy={busy} title={`Delete ${removing?.key}?`} text="Backend will fall back to its default value." />
    </>
  );
}

/* ---------------- Media ---------------- */
export function Media() {
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const s = useDebounce(q);
  const list = useFetch('/media', { page, limit: 30, ...(s && { q: s }) });
  const [uploading, setUploading] = useState(false);
  const [sel, setSel] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef();
  const write = can('media.write');

  const upload = async (files) => {
    setUploading(true);
    try {
      let before = 0; let after = 0;
      for (const f of files) { const m = await uploadImage(f); before += m.originalSize || 0; after += m.size || 0; }
      toast.success(`${files.length} uploaded · ${kb(before)} → ${kb(after)}`); list.reload();
    }
    catch (e) { toast.error(errMsg(e)); } finally { setUploading(false); input.current.value = ''; }
  };
  const copy = (url) => { navigator.clipboard.writeText(url); toast.success('URL copied'); };
  const saveAlt = async () => { try { await patch(`/media/${sel._id}`, { alt: sel.alt }); toast.success('Saved'); list.reload(); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async () => {
    setBusy(true);
    try { await del(`/media/${removing._id}`); setRemoving(null); setSel(null); list.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Media Library" subtitle="Every image is resized and compressed (WebP) before it is stored on Cloudflare R2. Tip: upload product/banner images from their own form so they get the right size."
        actions={write && <><input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files.length && upload([...e.target.files])} /><button className="btn-primary" disabled={uploading} onClick={() => input.current.click()}>{uploading ? <Spinner className="h-4 w-4 text-white" /> : <Upload className="h-4 w-4" />}Upload</button></>} />
      <div className="card">
        <div className="border-b border-stone-100 p-4"><div className="relative max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" /><input className="input pl-9" placeholder="Search alt / file…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div></div>
        {list.loading && !list.data ? <PageLoader /> : !list.data?.length ? <Empty text="No images yet" /> : (
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 lg:grid-cols-6">
            {list.data.map((m) => (
              <button key={m._id} onClick={() => setSel({ ...m })} className="group overflow-hidden rounded-xl border border-stone-200 bg-stone-50 text-left transition hover:border-brand-400 hover:shadow">
                <div className="aspect-square"><img src={imgSrc(m.url)} alt={m.alt || ''} loading="lazy" className="h-full w-full object-cover" /></div>
                <p className="truncate px-2 py-1.5 text-xs text-stone-500">{m.alt || m.key.split('/').pop()}</p>
              </button>
            ))}
          </div>
        )}
        <Pagination meta={list.meta} onPage={setPage} />
      </div>
      <Drawer open={Boolean(sel)} onClose={() => setSel(null)} title="Image details">
        {sel && (
          <div className="space-y-4">
            <img src={imgSrc(sel.url)} alt="" className="w-full rounded-xl border border-stone-200" />
            <Field label="URL"><div className="flex gap-2"><input readOnly className="input text-xs" value={sel.url} /><button className="icon-btn" onClick={() => copy(sel.url)}><Copy className="h-4 w-4" /></button></div></Field>
            <Field label="Alt text"><input className="input" disabled={!write} value={sel.alt || ''} onChange={(e) => setSel({ ...sel, alt: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2 text-sm text-stone-500"><span>Size</span><span>{kb(sel.size)}{sel.originalSize ? ` (uploaded ${kb(sel.originalSize)})` : ''}</span>{sel.width ? <><span>Dimensions</span><span>{sel.width}×{sel.height}px</span></> : null}{sel.preset ? <><span>Type</span><span className="capitalize">{sel.preset}</span></> : null}<span>Uploaded</span><span>{ago(sel.createdAt)}</span><span>By</span><span>{sel.uploadedBy?.name || '—'}</span></div>
            {write && <div className="flex gap-2"><button className="btn-primary flex-1" onClick={saveAlt}>Save alt</button><button className="btn-danger" onClick={() => setRemoving(sel)}><Trash2 className="h-4 w-4" />Delete</button></div>}
          </div>
        )}
      </Drawer>
      <Confirm open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={remove} busy={busy} title="Delete image?" text="Deleted from storage. Anywhere it's used will show a broken image." />
    </>
  );
}

/* ---------------- Audit logs ---------------- */
export function AuditLogs() {
  const [sel, setSel] = useState(null);
  return (
    <>
      <ResourcePage title="Audit Logs" subtitle="Every admin action that changed data." endpoint="/audit-logs" itemName="log" canCreate={false} canEdit={false} canDelete={false} search={false}
        filters={[
          { key: 'entity', label: 'All entities', options: ['Order', 'Product', 'ProductVariant', 'Inventory', 'Coupon', 'Refund', 'Setting', 'User', 'Role', 'Store', 'PurchaseOrder', 'Supplier', 'Media', 'OnboardingSlide'] },
          { key: 'from', label: 'From', type: 'date' }, { key: 'to', label: 'To', type: 'date' },
        ]}
        onRowClick={setSel}
        columns={[
          { label: 'Action', render: (r) => <span className="font-mono text-xs font-semibold">{r.action}</span> },
          { label: 'Entity', render: (r) => r.entity ? <Badge>{r.entity}</Badge> : '—' },
          { label: 'By', render: (r) => <Person u={r.by} /> },
          { label: 'When', render: (r) => <When v={r.createdAt} /> },
        ]} />
      <Drawer open={Boolean(sel)} onClose={() => setSel(null)} title={sel?.action}>
        {sel && <div className="space-y-3 text-sm"><p><b>Entity:</b> {sel.entity} <span className="font-mono text-xs text-stone-500">{sel.entityId}</span></p><p><b>By:</b> {sel.by?.name} ({sel.by?.mobile})</p><pre className="overflow-x-auto rounded-xl bg-stone-50 p-4 text-xs">{JSON.stringify(sel.changes ?? {}, null, 2)}</pre></div>}
      </Drawer>
    </>
  );
}

/* ---------------- My notifications ---------------- */
export function Notifications() {
  const [page, setPage] = useState(1);
  const list = useFetch('/notifications', { page, limit: 20 });
  const readAll = async () => { await post('/notifications/read-all'); list.reload(); window.dispatchEvent(new Event('notifications:read')); };
  return (
    <>
      <PageHeader title="Notifications" actions={<button className="btn-ghost" onClick={readAll}><CheckCheck className="h-4 w-4" />Mark all read</button>} />
      <div className="card divide-y divide-stone-100">
        {list.loading && !list.data ? <PageLoader /> : !list.data?.length ? <Empty text="No notifications" /> : list.data.map((n) => (
          <a key={n._id} href={n.order ? `/orders/${n.order}` : undefined} className={`flex gap-3 px-5 py-4 ${n.readAt ? '' : 'bg-brand-50/50'}`}>
            <Bell className={`mt-0.5 h-4 w-4 ${n.readAt ? 'text-stone-300' : 'text-brand-600'}`} />
            <div className="flex-1"><p className="text-sm font-semibold">{n.title}</p>{n.body && <p className="text-sm text-stone-500">{n.body}</p>}</div>
            <span className="text-xs text-stone-400">{ago(n.createdAt)}</span>
          </a>
        ))}
        <Pagination meta={list.meta} onPage={setPage} />
      </div>
    </>
  );
}
