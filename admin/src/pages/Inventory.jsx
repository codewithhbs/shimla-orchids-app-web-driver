import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, SlidersHorizontal, History, Pencil, AlertTriangle, RotateCcw } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { post, patch, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, Pagination, Empty, Modal, Drawer, Spinner, PageLoader, Field, Toggle } from '../components/ui.jsx';
import { FormFields, RefSelect, MoneyInput } from '../components/form.jsx';
import { Money, Badge, When } from '../components/cells.jsx';
import { variantLabel } from '../lib/labels.js';

const addFields = [
  { name: 'store', label: 'Branch', type: 'ref', endpoint: '/stores', required: true },
  { name: 'variant', label: 'Product variant', type: 'ref', endpoint: '/variants', labelFn: variantLabel, required: true, full: true },
  { name: 'mrp', label: 'MRP', type: 'money', required: true },
  { name: 'price', label: 'Selling price', type: 'money', required: true },
  { name: 'stock', label: 'Opening stock', type: 'number', min: 0 },
  { name: 'lowStockAt', label: 'Low stock alert at', type: 'number', min: 0 },
];

export default function Inventory() {
  const { can } = useAuth();
  const write = can('inventory.write');
  const [sp] = useSearchParams();
  const [store, setStore] = useState(null);
  const [variant, setVariant] = useState(sp.get('variant'));
  const [low, setLow] = useState(sp.get('lowStock') === 'true');
  const [page, setPage] = useState(1);
  const list = useFetch('/inventory', { page, limit: 20, ...(store && { store }), ...(variant && { variant }), ...(low && { lowStock: 'true' }) });
  const [add, setAdd] = useState(null);
  const [edit, setEdit] = useState(null);
  const [adj, setAdj] = useState(null);
  const [hist, setHist] = useState(null);
  const moves = useFetch(hist ? `/inventory/${hist._id}/movements` : null);
  const [busy, setBusy] = useState(false);

  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); list.reload(); return true; } catch (e) { toast.error(errMsg(e)); return false; } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Inventory" subtitle="Price and stock of every variant, per branch. Amounts in ₹."
        actions={write && <button className="btn-primary" onClick={() => setAdd({ stock: 0, lowStockAt: 5 })}><Plus className="h-4 w-4" />Add stock item</button>} />
      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-4">
          <div className="w-56"><RefSelect endpoint="/stores" value={store} onChange={(v) => { setStore(v); setPage(1); }} placeholder="All branches" /></div>
          <div className="w-80"><RefSelect endpoint="/variants" labelFn={variantLabel} label={variantLabel} value={variant} onChange={(v) => { setVariant(v); setPage(1); }} placeholder="All products" /></div>
          <button onClick={() => { setLow(!low); setPage(1); }} className={`btn ${low ? 'bg-red-600 text-white' : 'border border-stone-200 bg-white text-stone-600'}`}><AlertTriangle className="h-4 w-4" />Low stock</button>
          {(store || variant || low) && <button className="btn-ghost" onClick={() => { setStore(null); setVariant(null); setLow(false); }}><RotateCcw className="h-4 w-4" />Reset</button>}
        </div>
        {list.loading && !list.data ? <PageLoader /> : !list.data?.length ? <Empty text="No stock items" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/60"><tr>{['Product', 'Branch', 'MRP', 'Price', 'Stock', 'Reserved', 'Free', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-stone-100">
                {list.data.map((r) => {
                  const free = r.stock - r.reserved;
                  const isLow = r.stock <= r.lowStockAt;
                  return (
                    <tr key={r._id} className="hover:bg-stone-50/70">
                      <td className="td"><p className="font-semibold">{r.variant?.product?.name}</p><p className="text-xs text-stone-500">{r.variant?.label} · {r.variant?.sku}</p></td>
                      <td className="td">{r.store?.name}</td>
                      <td className="td"><Money v={r.mrp} /></td>
                      <td className="td"><Money v={r.price} /></td>
                      <td className="td"><span className={`font-bold ${isLow ? 'text-red-600' : ''}`}>{r.stock}</span>{isLow && <span className="ml-1 text-xs text-red-500">low</span>}</td>
                      <td className="td text-stone-500">{r.reserved}</td>
                      <td className="td font-medium">{free}</td>
                      <td className="td">{r.isAvailable ? <Badge tone="green">Available</Badge> : <Badge>Hidden</Badge>}</td>
                      <td className="td"><div className="flex justify-end gap-0.5">
                        {write && <button title="Adjust stock" className="icon-btn hover:text-brand-700" onClick={() => setAdj({ row: r, type: 'purchase', quantity: '', note: '' })}><SlidersHorizontal className="h-4 w-4" /></button>}
                        {write && <button title="Edit price" className="icon-btn hover:text-brand-700" onClick={() => setEdit({ ...r })}><Pencil className="h-4 w-4" /></button>}
                        <button title="History" className="icon-btn" onClick={() => setHist(r)}><History className="h-4 w-4" /></button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={list.meta} onPage={setPage} />
      </div>

      <Modal open={Boolean(add)} onClose={() => setAdd(null)} title="Add stock item"
        footer={<><button className="btn-ghost" onClick={() => setAdd(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={async () => (await run(() => post('/inventory', { ...add, stock: Number(add.stock || 0), lowStockAt: Number(add.lowStockAt ?? 5) }), 'Stock item added')) && setAdd(null)}>Save</button></>}>
        {add && <FormFields fields={addFields} form={add} setForm={setAdd} />}
      </Modal>

      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={`Edit · ${edit?.variant?.product?.name || ''} ${edit?.variant?.label || ''}`}
        footer={<><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={async () => (await run(() => patch(`/inventory/${edit._id}`, { mrp: edit.mrp, price: edit.price, lowStockAt: Number(edit.lowStockAt), isAvailable: edit.isAvailable }), 'Updated')) && setEdit(null)}>Save</button></>}>
        {edit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="MRP"><MoneyInput value={edit.mrp} onChange={(v) => setEdit({ ...edit, mrp: v })} /></Field>
            <Field label="Selling price" hint={edit.mrp ? `${Math.round((1 - edit.price / edit.mrp) * 100)}% OFF shown in app` : ''}><MoneyInput value={edit.price} onChange={(v) => setEdit({ ...edit, price: v })} /></Field>
            <Field label="Low stock alert at"><input type="number" className="input" value={edit.lowStockAt} onChange={(e) => setEdit({ ...edit, lowStockAt: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Toggle label="Available in app" checked={edit.isAvailable} onChange={(v) => setEdit({ ...edit, isAvailable: v })} /></div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(adj)} onClose={() => setAdj(null)} title="Adjust stock"
        footer={<><button className="btn-ghost" onClick={() => setAdj(null)}>Cancel</button><button className="btn-primary" disabled={busy || !Number(adj?.quantity)} onClick={async () => (await run(() => post(`/inventory/${adj.row._id}/adjust`, { type: adj.type, quantity: Number(adj.quantity), note: adj.note || undefined }), 'Stock adjusted')) && setAdj(null)}>{busy && <Spinner className="h-4 w-4 text-white" />}Apply</button></>}>
        {adj && (
          <div className="space-y-4">
            <p className="text-sm text-stone-600">{adj.row.variant?.product?.name} {adj.row.variant?.label} · current <b>{adj.row.stock}</b></p>
            <Field label="Type"><select className="input" value={adj.type} onChange={(e) => setAdj({ ...adj, type: e.target.value })}>
              <option value="purchase">Purchase (+)</option><option value="return">Return (+)</option><option value="wastage">Wastage (−)</option><option value="damage">Damage (−)</option><option value="adjustment">Manual adjustment (±)</option>
            </select></Field>
            <Field label="Quantity" hint={adj.type === 'adjustment' ? 'Use negative number to reduce' : 'Sign is applied automatically'}><input type="number" className="input" value={adj.quantity} onChange={(e) => setAdj({ ...adj, quantity: e.target.value })} /></Field>
            <Field label="Note"><input className="input" value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} /></Field>
          </div>
        )}
      </Modal>

      <Drawer open={Boolean(hist)} onClose={() => setHist(null)} title="Stock movements">
        {!moves.data ? <PageLoader /> : !moves.data.length ? <Empty text="No movements" /> : (
          <ul className="divide-y divide-stone-100">
            {moves.data.map((m) => (
              <li key={m._id} className="flex items-center justify-between py-3 text-sm">
                <div><p className="font-semibold capitalize">{m.type}</p><p className="text-xs text-stone-500">{m.note || ''} {m.by?.name ? `· ${m.by.name}` : ''}</p><When v={m.createdAt} /></div>
                <span className={`text-base font-bold ${m.quantity > 0 ? 'text-brand-700' : 'text-red-600'}`}>{m.quantity > 0 ? '+' : ''}{m.quantity}</span>
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </>
  );
}
