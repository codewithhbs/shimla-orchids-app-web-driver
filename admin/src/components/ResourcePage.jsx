import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Search, RotateCcw } from 'lucide-react';
import { useFetch, useDebounce } from '../lib/hooks.js';
import { post, patch, del, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, Pagination, Empty, Modal, Confirm, Spinner, PageLoader } from './ui.jsx';
import { FormFields } from './form.jsx';

/*
  Generic list + create/edit modal for crud() endpoints.
  columns: [{ key, label, render(row) }]
  fields:  form fields (see form.jsx FieldInput)
  filters: [{ key, label, options }]
*/
export default function ResourcePage({
  title, subtitle, endpoint, perm, columns, fields = [], filters = [], search = true, paginated = true,
  defaults = {}, toForm = (r) => r, toBody = (f) => f, canCreate = true, canEdit = true, canDelete = true,
  deleteText = 'This record will be removed (or disabled).', rowActions, headerActions, wide, onRowClick, params: extraParams = {},
  createLabel = 'Add new', itemName = 'record', idOf = (r) => r._id, reloadKey, openWith,
}) {
  const { can } = useAuth();
  const write = !perm || can(`${perm}.write`);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [f, setF] = useState({});
  const [form, setForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const s = useDebounce(q);
  const params = useMemo(() => ({ ...extraParams, ...Object.fromEntries(Object.entries({ ...f, q: s }).filter(([, v]) => v !== '' && v != null)), ...(paginated && { page, limit: 20 }) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [f, s, page, paginated, JSON.stringify(extraParams), reloadKey]);
  const list = useFetch(endpoint, params);

  const open = (row) => setForm(row ? { ...toForm(row) } : { ...defaults });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (openWith) setForm({ ...defaults, ...openWith }); }, [JSON.stringify(openWith || null)]);
  const save = async () => {
    setBusy(true);
    try {
      const body = toBody(form);
      if (form._id) await patch(`${endpoint}/${form._id}`, body); else await post(endpoint, body);
      toast.success(form._id ? 'Updated' : 'Created');
      setForm(null); list.reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await del(`${endpoint}/${idOf(removing)}`); toast.success('Removed'); setRemoving(null); list.reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const rows = list.data || [];
  const showActions = write && (canEdit || canDelete) || rowActions;

  return (
    <>
      <PageHeader title={title} subtitle={subtitle} actions={<>{headerActions}{write && canCreate && fields.length > 0 && <button className="btn-primary" onClick={() => open(null)}><Plus className="h-4 w-4" />{createLabel}</button>}</>} />
      <div className="card">
        {(search || filters.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-4">
            {search && (
              <div className="relative min-w-56 flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input className="input pl-9" placeholder="Search…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
              </div>
            )}
            {filters.map((x) => (
              x.type === 'date' ? <input key={x.key} type="date" title={x.label} className="input w-auto" value={f[x.key] || ''} onChange={(e) => { setF({ ...f, [x.key]: e.target.value }); setPage(1); }} />
                : (
                  <select key={x.key} className="input w-auto" value={f[x.key] || ''} onChange={(e) => { setF({ ...f, [x.key]: e.target.value }); setPage(1); }}>
                    <option value="">{x.label}</option>
                    {x.options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o.replace(/_/g, ' ')}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
                  </select>
                )
            ))}
            {(Object.values(f).some(Boolean) || q) && <button className="btn-ghost" onClick={() => { setF({}); setQ(''); setPage(1); }}><RotateCcw className="h-4 w-4" />Reset</button>}
          </div>
        )}
        {list.loading && !list.data ? <PageLoader /> : !rows.length ? <Empty text={`No ${itemName}s found`} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/60"><tr>{columns.map((c) => <th key={c.key || c.label} className="th">{c.label}</th>)}{showActions && <th className="th text-right">Actions</th>}</tr></thead>
              <tbody className={`divide-y divide-stone-100 ${list.loading ? 'opacity-50' : ''}`}>
                {rows.map((r) => (
                  <tr key={r._id || JSON.stringify(r)} className={`hover:bg-stone-50/70 ${onRowClick ? 'cursor-pointer' : ''}`} onClick={() => onRowClick?.(r)}>
                    {columns.map((c) => <td key={c.key || c.label} className="td">{c.render ? c.render(r, list.reload) : (r[c.key] ?? '—')}</td>)}
                    {showActions && (
                      <td className="td" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-0.5">
                          {rowActions?.(r, list.reload)}
                          {write && canEdit && fields.length > 0 && <button title="Edit" className="icon-btn hover:text-brand-700" onClick={() => open(r)}><Pencil className="h-4 w-4" /></button>}
                          {write && canDelete && <button title="Delete" className="icon-btn hover:bg-red-50 hover:text-red-600" onClick={() => setRemoving(r)}><Trash2 className="h-4 w-4" /></button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {paginated && <Pagination meta={list.meta} onPage={setPage} />}
      </div>

      <Modal wide={wide} open={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? `Edit ${itemName}` : `New ${itemName}`}
        footer={<><button className="btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={save}>{busy && <Spinner className="h-4 w-4 text-white" />}Save</button></>}>
        {form && <FormFields fields={fields} form={form} setForm={setForm} />}
      </Modal>
      <Confirm open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={remove} busy={busy} text={deleteText} />
    </>
  );
}
