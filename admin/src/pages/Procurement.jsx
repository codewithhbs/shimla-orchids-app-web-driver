import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2, BookOpen, IndianRupee, PackageCheck, Send, XCircle } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import VendorAccount from '../components/VendorAccount.jsx';
import { Active, Money, StatusPill, When, Badge } from '../components/cells.jsx';
import { Drawer, Modal, PageLoader, Field, Spinner, Empty } from '../components/ui.jsx';
import { RefSelect, MoneyInput, FormFields } from '../components/form.jsx';
import { useFetch } from '../lib/hooks.js';
import { get, post, patch, del, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { variantLabel } from '../lib/labels.js';
import { rupees, dateTime } from '../lib/format.js';

const party = [
  { name: 'name', label: 'Name', required: true },
  { name: 'mobile', label: 'Mobile', required: true, maxLength: 10 },
  { name: 'contactPerson', label: 'Contact person' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'gstin', label: 'GSTIN', upper: true },
  { name: 'isActive', label: 'Active', type: 'switch' },
  { name: 'address', label: 'Address', type: 'textarea', rows: 2 },
];
const partyCols = [
  { label: 'Name', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-stone-500">{r.contactPerson}</p></div> },
  { label: 'Mobile', key: 'mobile' },
  { label: 'GSTIN', render: (r) => r.gstin || '—' },
];
const activeFilter = [{ key: 'isActive', label: 'All status', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] }];

const blockedFilter = { key: 'blocked', label: 'All vendors', options: [{ value: 'true', label: 'Blocked' }] };

// Portal access of a bulk vendor. Website registrations are approved automatically
function Access({ vendor: v, reload }) {
  const { can } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!v.bulkEnabled && !v.selfRegistered && !v.blocked) return '—';
  const blocked = v.blocked || v.approval === 'rejected' || !v.bulkEnabled || !v.isActive;
  const toggle = async () => {
    if (!blocked && !window.confirm(`Block ${v.name}? They will not be able to order.`)) return;
    setBusy(true);
    try { await post(`/vendors/${v._id}/block`, { blocked: !blocked }); toast.success(blocked ? 'Vendor unblocked' : 'Vendor blocked'); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-2">
      <span className={`text-xs font-semibold ${blocked ? 'text-red-600' : 'text-brand-700'}`}>{blocked ? 'Blocked' : 'Allowed'}</span>
      {can('vendors.write') && <button className={`btn-ghost px-3 py-1.5 text-xs ${blocked ? '' : 'text-red-600'}`} disabled={busy} onClick={toggle}>{blocked ? 'Unblock' : 'Block'}</button>}
    </div>
  );
}

export function Vendors() {
  const [account, setAccount] = useState(null);
  return (
    <>
    <ResourcePage title="Vendors" subtitle="Sellers whose products you list. Commission is used in settlement report." endpoint="/vendors" perm="vendors" itemName="vendor" createLabel="Add vendor"
      defaults={{ isActive: true, commissionPercent: 0, bulkEnabled: false, bulkDiscountPercent: 0, minBulkOrder: 0, creditLimit: 0, creditDays: 15 }} filters={[blockedFilter, ...activeFilter]}
      fields={[...party.slice(0, 5), { name: 'commissionPercent', label: 'Commission %', type: 'number', min: 0, max: 100 },
        { name: 'bulkEnabled', label: 'Bulk ordering', type: 'switch', switchLabel: 'Can log in on website (with this mobile) and place bulk orders', full: true },
        { name: 'bulkDiscountPercent', label: 'Bulk discount %', type: 'number', min: 0, max: 90 },
        { name: 'minBulkOrder', label: 'Minimum bulk order', type: 'money' },
        { name: 'creditLimit', label: 'Credit limit (0 = no credit)', type: 'money' },
        { name: 'creditDays', label: 'Credit days after delivery', type: 'number', min: 0, max: 180 },
        ...party.slice(5)]}
      rowActions={(r) => (r.bulkEnabled || r.creditLimit > 0) && <button title="Credit account" className="icon-btn hover:text-brand-700" onClick={() => setAccount(r)}><BookOpen className="h-4 w-4" /></button>}
      columns={[...partyCols, { label: 'Commission', render: (r) => `${r.commissionPercent || 0}%` }, { label: 'Bulk', render: (r) => (r.bulkEnabled ? `Yes · ${r.bulkDiscountPercent || 0}% off` : '—') }, { label: 'Vendor login', render: (r, reload) => <Access vendor={r} reload={reload} /> }, { label: 'Status', render: (r) => <Active v={r.isActive} /> }]} />
    <VendorAccount vendor={account} onClose={() => setAccount(null)} />
    </>
  );
}

function SupplierProducts({ value = [], onChange }) {
  return (
    <div className="space-y-2">
      {value.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="flex-1"><RefSelect endpoint="/variants" label={variantLabel} value={p.variant} onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...x, variant: v } : x)))} /></div>
          <div className="w-36"><MoneyInput value={p.purchasePrice} onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...x, purchasePrice: v } : x)))} placeholder="Buy price" /></div>
          <button type="button" className="icon-btn" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" className="btn-ghost py-1.5" onClick={() => onChange([...value, { variant: null, purchasePrice: 0 }])}><Plus className="h-4 w-4" />Add product</button>
    </div>
  );
}

export function Suppliers() {
  const [ledger, setLedger] = useState(null);
  const [pay, setPay] = useState(null);
  return (
    <>
      <ResourcePage title="Suppliers" subtitle="Who you buy stock from. Balance increases when a PO is received." endpoint="/suppliers" perm="suppliers" itemName="supplier" createLabel="Add supplier" wide
        defaults={{ isActive: true, products: [] }} filters={activeFilter}
        fields={[...party, { name: 'products', label: 'Products & purchase price', type: 'custom', full: true, render: (p) => <SupplierProducts {...p} /> }]}
        toForm={(r) => ({ ...r, products: (r.products || []).map((p) => ({ variant: p.variant?._id || p.variant, purchasePrice: p.purchasePrice })) })}
        toBody={(f) => ({ name: f.name, mobile: f.mobile, contactPerson: f.contactPerson, email: f.email, address: f.address, gstin: f.gstin, isActive: f.isActive, products: (f.products || []).filter((p) => p.variant) })}
        rowActions={(r) => <>
          <button title="Ledger" className="icon-btn hover:text-brand-700" onClick={() => setLedger(r)}><BookOpen className="h-4 w-4" /></button>
          <button title="Record payment" className="icon-btn hover:text-brand-700" onClick={() => setPay({ supplier: r._id, amount: r.balanceDue, mode: 'upi' })}><IndianRupee className="h-4 w-4" /></button>
        </>}
        columns={[...partyCols, { label: 'Balance due', render: (r) => <span className={r.balanceDue ? 'font-bold text-red-600' : ''}>{rupees(r.balanceDue)}</span> }, { label: 'Status', render: (r) => <Active v={r.isActive} /> }]} />
      <Ledger supplier={ledger} onClose={() => setLedger(null)} />
      <PaymentModal value={pay} onClose={() => setPay(null)} />
    </>
  );
}

function Ledger({ supplier, onClose }) {
  const { data } = useFetch(supplier ? `/reports/suppliers/${supplier._id}` : null);
  let bal = 0;
  return (
    <Drawer open={Boolean(supplier)} onClose={onClose} title={`Ledger · ${supplier?.name || ''}`}>
      {!data ? <PageLoader /> : (
        <>
          <div className="mb-4 rounded-xl bg-red-50 p-4"><p className="text-xs font-semibold uppercase text-red-700">Balance due</p><p className="text-2xl font-bold text-red-700">{rupees(data.balanceDue)}</p></div>
          {!data.entries.length ? <Empty text="No entries" /> : (
            <table className="w-full text-sm"><thead><tr><th className="th px-0">Date</th><th className="th">Ref</th><th className="th text-right">Amount</th><th className="th px-0 text-right">Balance</th></tr></thead>
              <tbody className="divide-y divide-stone-100">{data.entries.map((e, i) => { bal += e.amount; return (
                <tr key={i}><td className="py-2 text-xs text-stone-500">{dateTime(e.date)}</td><td className="td"><p className="capitalize">{e.type}</p><p className="text-xs text-stone-400">{e.ref}</p></td>
                  <td className={`td text-right font-medium ${e.amount < 0 ? 'text-brand-700' : ''}`}>{rupees(e.amount)}</td><td className="py-2 text-right">{rupees(bal)}</td></tr>); })}</tbody></table>
          )}
        </>
      )}
    </Drawer>
  );
}

function PaymentModal({ value, onClose, onDone }) {
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setF(value); }, [value]);
  const form = f;
  const close = () => onClose();
  const save = async () => {
    setBusy(true);
    try { await post('/supplier-payments', { supplier: form.supplier?._id || form.supplier, purchaseOrder: form.purchaseOrder || undefined, amount: form.amount, mode: form.mode, reference: form.reference || undefined }); toast.success('Payment recorded'); onDone?.(); close(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={Boolean(value && f)} onClose={close} title="Record supplier payment"
      footer={<><button className="btn-ghost" onClick={close}>Cancel</button><button className="btn-primary" disabled={busy} onClick={save}>Save payment</button></>}>
      {form && <FormFields form={form} setForm={setF} fields={[
        { name: 'supplier', label: 'Supplier', type: 'ref', endpoint: '/suppliers', required: true, full: true },
        { name: 'purchaseOrder', label: 'Against PO (optional)', type: 'ref', endpoint: '/purchase-orders', labelKey: 'number', params: { supplier: form.supplier?._id || form.supplier }, full: true },
        { name: 'amount', label: 'Amount', type: 'money', required: true },
        { name: 'mode', label: 'Mode', type: 'select', options: ['cash', 'upi', 'bank', 'cheque'], required: true },
        { name: 'reference', label: 'Reference / UTR', full: true },
      ]} />}
    </Modal>
  );
}

export function SupplierPayments() {
  const [pay, setPay] = useState(null);
  const [k, setK] = useState(0);
  return (
    <>
      <ResourcePage title="Supplier Payments" endpoint="/supplier-payments" perm="payments" itemName="payment" search={false} canEdit={false} canDelete={false} reloadKey={k}
        headerActions={<button className="btn-primary" onClick={() => setPay({ mode: 'upi' })}><Plus className="h-4 w-4" />Record payment</button>}
        columns={[
          { label: 'Supplier', render: (r) => r.supplier?.name },
          { label: 'PO', render: (r) => r.purchaseOrder?.number || '—' },
          { label: 'Amount', render: (r) => <Money v={r.amount} /> },
          { label: 'Mode', render: (r) => <Badge>{r.mode}</Badge> },
          { label: 'Reference', render: (r) => r.reference || '—' },
          { label: 'Paid', render: (r) => <When v={r.paidAt} /> },
        ]} />
      <PaymentModal value={pay} onClose={() => setPay(null)} onDone={() => setK(k + 1)} />
    </>
  );
}

/* ---------- Purchase orders ---------- */

function PoItems({ value = [], onChange }) {
  const total = value.reduce((s, i) => s + (Number(i.quantity) || 0) * (i.purchasePrice || 0), 0);
  return (
    <div className="space-y-2">
      {value.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="flex-1"><RefSelect endpoint="/variants" label={variantLabel} value={p.variant} onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...x, variant: v } : x)))} /></div>
          <input type="number" min={1} className="input w-24" placeholder="Qty" value={p.quantity} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} />
          <div className="w-32"><MoneyInput value={p.purchasePrice} placeholder="Rate" onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...x, purchasePrice: v } : x)))} /></div>
          <button type="button" className="icon-btn" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <button type="button" className="btn-ghost py-1.5" onClick={() => onChange([...value, { variant: null, quantity: 1, purchasePrice: 0 }])}><Plus className="h-4 w-4" />Add item</button>
        <span className="text-sm">Total: <b>{rupees(total)}</b></span>
      </div>
    </div>
  );
}

const poFields = [
  { name: 'supplier', label: 'Supplier', type: 'ref', endpoint: '/suppliers', required: true },
  { name: 'store', label: 'Deliver to branch', type: 'ref', endpoint: '/stores', required: true },
  { name: 'expectedAt', label: 'Expected on', type: 'date' },
  { name: 'items', label: 'Items', type: 'custom', full: true, render: (p) => <PoItems {...p} /> },
];
const poBody = (f) => ({
  supplier: f.supplier?._id || f.supplier, store: f.store?._id || f.store, expectedAt: f.expectedAt || undefined,
  items: (f.items || []).filter((i) => i.variant).map((i) => ({ variant: i.variant?._id || i.variant, quantity: Number(i.quantity), purchasePrice: i.purchasePrice || 0 })),
});

export function PurchaseOrders() {
  const [open, setOpen] = useState(null);
  const [k, setK] = useState(0);
  return (
    <>
      <ResourcePage title="Purchase Orders" subtitle="Draft → Ordered → Receive (adds stock to inventory)." endpoint="/purchase-orders" perm="purchases" itemName="purchase order" createLabel="New PO" wide search={false} reloadKey={k}
        defaults={{ items: [{ variant: null, quantity: 1, purchasePrice: 0 }] }} fields={poFields} toBody={poBody} canEdit={false} canDelete={false}
        onRowClick={(r) => setOpen(r._id)}
        filters={[{ key: 'status', label: 'All status', options: ['draft', 'ordered', 'partial', 'received', 'cancelled'] }]}
        columns={[
          { label: 'PO', render: (r) => <span className="font-mono text-xs font-semibold">{r.number}</span> },
          { label: 'Supplier', render: (r) => r.supplier?.name },
          { label: 'Branch', render: (r) => r.store?.name },
          { label: 'Items', render: (r) => r.items?.length },
          { label: 'Total', render: (r) => <Money v={r.total} /> },
          { label: 'Status', render: (r) => <StatusPill s={r.status} /> },
          { label: 'Created', render: (r) => <When v={r.createdAt} /> },
        ]} />
      <PoDrawer id={open} onClose={() => setOpen(null)} onChange={() => setK(k + 1)} />
    </>
  );
}

function PoDrawer({ id, onClose, onChange }) {
  const { can } = useAuth();
  const write = can('purchases.write');
  const po = useFetch(id ? `/purchase-orders/${id}` : null);
  const [edit, setEdit] = useState(null);
  const [recv, setRecv] = useState(null);
  const [busy, setBusy] = useState(false);
  const d = po.data;
  const act = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); po.reload(); onChange(); return true; } catch (e) { toast.error(errMsg(e)); return false; } finally { setBusy(false); }
  };
  const startReceive = async () => {
    const rows = await Promise.all(d.items.filter((i) => i.received < i.quantity).map(async (i) => {
      const inv = await get('/inventory', { store: d.store._id, variant: i.variant._id, limit: 1 }).catch(() => ({ data: [] }));
      return { variant: i.variant._id, name: variantLabel(i.variant), pending: i.quantity - i.received, quantity: i.quantity - i.received, isNew: !inv.data?.length, mrp: null, price: null };
    }));
    setRecv(rows);
  };
  return (
    <Drawer open={Boolean(id)} onClose={onClose} title={d ? d.number : 'Purchase order'}>
      {!d || d._id !== id ? <PageLoader /> : (
        <div className="space-y-5">
          <div className="flex items-center justify-between"><StatusPill s={d.status} /><span className="text-xs text-stone-500">{dateTime(d.createdAt)}</span></div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><p className="label">Supplier</p>{d.supplier?.name}</div><div><p className="label">Branch</p>{d.store?.name}</div>
            <div><p className="label">Expected</p>{d.expectedAt ? dateTime(d.expectedAt) : '—'}</div><div><p className="label">Total</p><b>{rupees(d.total)}</b></div>
          </div>
          <table className="w-full text-sm"><thead><tr><th className="th px-0">Item</th><th className="th text-right">Qty</th><th className="th text-right">Recd</th><th className="th px-0 text-right">Rate</th></tr></thead>
            <tbody className="divide-y divide-stone-100">{d.items.map((i) => <tr key={i._id}><td className="py-2">{variantLabel(i.variant)}</td><td className="td text-right">{i.quantity}</td><td className="td text-right">{i.received}</td><td className="py-2 text-right">{rupees(i.purchasePrice)}</td></tr>)}</tbody></table>
          {write && (
            <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-4">
              {d.status === 'draft' && <>
                <button className="btn-primary" disabled={busy} onClick={() => act(() => patch(`/purchase-orders/${id}/status`, { status: 'ordered' }), 'Marked as ordered')}><Send className="h-4 w-4" />Mark ordered</button>
                <button className="btn-ghost" onClick={() => setEdit({ supplier: d.supplier._id, store: d.store._id, expectedAt: d.expectedAt, items: d.items.map((i) => ({ variant: i.variant._id, quantity: i.quantity, purchasePrice: i.purchasePrice })) })}>Edit</button>
                <button className="btn-danger" disabled={busy} onClick={async () => (await act(() => del(`/purchase-orders/${id}`), 'Deleted')) && onClose()}><Trash2 className="h-4 w-4" />Delete</button>
              </>}
              {['ordered', 'partial'].includes(d.status) && <button className="btn-primary" onClick={startReceive}><PackageCheck className="h-4 w-4" />Receive stock</button>}
              {['draft', 'ordered'].includes(d.status) && <button className="btn-danger" disabled={busy} onClick={() => act(() => patch(`/purchase-orders/${id}/status`, { status: 'cancelled' }), 'Cancelled')}><XCircle className="h-4 w-4" />Cancel</button>}
            </div>
          )}
          <Modal wide open={Boolean(edit)} onClose={() => setEdit(null)} title="Edit draft PO"
            footer={<><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={async () => (await act(() => patch(`/purchase-orders/${id}`, poBody(edit)), 'PO updated')) && setEdit(null)}>Save</button></>}>
            {edit && <FormFields fields={poFields} form={edit} setForm={setEdit} />}
          </Modal>
          <Modal wide open={Boolean(recv)} onClose={() => setRecv(null)} title="Receive stock"
            footer={<><button className="btn-ghost" onClick={() => setRecv(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={async () => {
              const items = recv.filter((r) => Number(r.quantity) > 0).map((r) => ({ variant: r.variant, quantity: Number(r.quantity), ...(r.mrp != null && { mrp: r.mrp }), ...(r.price != null && { price: r.price }) }));
              if ((await act(() => post(`/purchase-orders/${id}/receive`, { items }), 'Stock received'))) setRecv(null);
            }}>{busy && <Spinner className="h-4 w-4 text-white" />}Receive</button></>}>
            {recv && (
              <div className="space-y-3">
                {recv.map((r, i) => (
                  <div key={r.variant} className="grid items-end gap-2 rounded-xl border border-stone-200 p-3 sm:grid-cols-4">
                    <div className="sm:col-span-4 text-sm font-semibold">{r.name} <span className="font-normal text-stone-500">· pending {r.pending}</span>{r.isNew && <Badge tone="amber">New in branch – set MRP & price</Badge>}</div>
                    <Field label="Qty now"><input type="number" min={0} max={r.pending} className="input" value={r.quantity} onChange={(e) => setRecv(recv.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} /></Field>
                    <Field label={`MRP${r.isNew ? ' *' : ''}`}><MoneyInput value={r.mrp} onChange={(v) => setRecv(recv.map((x, j) => (j === i ? { ...x, mrp: v } : x)))} /></Field>
                    <Field label={`Price${r.isNew ? ' *' : ''}`}><MoneyInput value={r.price} onChange={(v) => setRecv(recv.map((x, j) => (j === i ? { ...x, price: v } : x)))} /></Field>
                  </div>
                ))}
              </div>
            )}
          </Modal>
        </div>
      )}
    </Drawer>
  );
}
