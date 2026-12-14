import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Plus, Search, RotateCcw, Bell, Truck, Clock, FileText, Image as ImageIcon, MapPin, Phone, CheckCircle2, XCircle, IndianRupee, Undo2, Navigation, Trash2,
} from 'lucide-react';
import { useFetch, useDebounce } from '../lib/hooks.js';
import { get, post, patch, pub, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, Pagination, Empty, PageLoader, Modal, Field, Spinner } from '../components/ui.jsx';
import { RefSelect, MoneyInput, AddressSearch, toDateTime } from '../components/form.jsx';
import { StatusPill, Money, When, Badge, Thumb } from '../components/cells.jsx';
import { ORDER_STATUS, FLOW, variantLabel } from '../lib/labels.js';
import { rupees, dateTime } from '../lib/format.js';

export function Orders() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { can } = useAuth();
  const [f, setF] = useState({ status: sp.get('status') || '', paymentStatus: '', paymentMethod: '', from: '', to: '', unseen: sp.get('unseen') || '', store: null });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const s = useDebounce(q);
  const params = useMemo(() => ({ page, limit: 20, ...Object.fromEntries(Object.entries({ ...f, q: s }).filter(([, v]) => v)) }), [f, s, page]);
  const list = useFetch('/orders', params);
  const set = (k, v) => { setF({ ...f, [k]: v }); setPage(1); };

  useEffect(() => {
    const onNew = () => list.reload();
    window.addEventListener('order:new', onNew);
    return () => window.removeEventListener('order:new', onNew);
  }, [list]);

  return (
    <>
      <PageHeader title="Orders" subtitle="Live orders update automatically."
        actions={can('orders.write') && <Link to="/orders/new" className="btn-primary"><Plus className="h-4 w-4" />Manual order</Link>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {['', 'placed', 'accepted', 'processing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'].map((st) => (
          <button key={st} onClick={() => set('status', st)} className={`btn py-1.5 ${f.status === st ? 'bg-brand-700 text-white' : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'}`}>{st ? st.replace(/_/g, ' ') : 'All'}</button>
        ))}
      </div>
      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-4">
          <div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" /><input className="input pl-9" placeholder="Order number…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
          <div className="w-48"><RefSelect endpoint="/stores" value={f.store} onChange={(v) => set('store', v)} placeholder="All branches" /></div>
          <select className="input w-auto" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="">All status</option>{ORDER_STATUS.map((x) => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}</select>
          <select className="input w-auto" value={f.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value)}><option value="">All payments</option><option value="cod">COD</option><option value="online">Online</option><option value="credit">Vendor credit</option></select>
          <select className="input w-auto" value={f.paymentStatus} onChange={(e) => set('paymentStatus', e.target.value)}><option value="">All payment</option>{['pending', 'paid', 'failed', 'refund_initiated', 'partially_refunded', 'refunded'].map((x) => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}</select>
          <input type="date" className="input w-auto" value={f.from} onChange={(e) => set('from', e.target.value)} />
          <input type="date" className="input w-auto" value={f.to} onChange={(e) => set('to', e.target.value)} />
          <button onClick={() => set('unseen', f.unseen ? '' : 'true')} className={`btn ${f.unseen ? 'bg-amber-500 text-white' : 'border border-stone-200 bg-white text-stone-600'}`}><Bell className="h-4 w-4" />Unseen</button>
          {(Object.values(f).some(Boolean) || q) && <button className="btn-ghost" onClick={() => { setF({ status: '', paymentStatus: '', paymentMethod: '', from: '', to: '', unseen: '', store: null }); setQ(''); }}><RotateCcw className="h-4 w-4" /></button>}
        </div>
        {list.loading && !list.data ? <PageLoader /> : !list.data?.length ? <Empty text="No orders" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/60"><tr>{['Order', 'Customer', 'Branch', 'Items', 'Total', 'Payment', 'Status', 'Placed'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-stone-100">
                {list.data.map((o) => (
                  <tr key={o._id} onClick={() => nav(`/orders/${o._id}`)} className={`cursor-pointer hover:bg-stone-50 ${o.status === 'placed' && !o.seenByAdminAt ? 'bg-amber-50/60' : ''}`}>
                    <td className="td"><p className="font-mono text-xs font-bold">{o.number}</p>{o.status === 'placed' && !o.seenByAdminAt && <Badge tone="amber">NEW</Badge>}</td>
                    <td className="td"><p className="font-medium">{o.user?.name || o.addressSnapshot?.name}</p><p className="text-xs text-stone-500">{o.user?.mobile}</p></td>
                    <td className="td">{o.store?.name}</td>
                    <td className="td">{o.items?.length}</td>
                    <td className="td"><Money v={o.total} /></td>
                    <td className="td"><p className="text-xs font-semibold uppercase">{o.paymentMethod}{o.channel === 'vendor' && <span className="badge ml-1 bg-amber-100 text-amber-800">Bulk</span>}</p><StatusPill s={o.paymentStatus} /></td>
                    <td className="td"><StatusPill s={o.status} /></td>
                    <td className="td"><When v={o.createdAt} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={list.meta} onPage={setPage} />
      </div>
    </>
  );
}

/* ---------- Order detail ---------- */

const Section = ({ title, children, actions }) => (
  <div className="card">
    <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3.5"><h3 className="font-semibold">{title}</h3>{actions}</div>
    <div className="p-5">{children}</div>
  </div>
);

export function OrderDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const { data, reload } = useFetch(`/orders/${id}`);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const [dist, setDist] = useState(null);

  useEffect(() => { post(`/orders/${id}/seen`).catch(() => {}); }, [id]);
  const o = data?.order;
  const loc = o?.addressSnapshot?.location?.coordinates;
  useEffect(() => {
    if (!o?.store?._id || !loc) return;
    get('/maps/distance', { storeId: o.store._id, toLat: loc[1], toLng: loc[0] }).then((r) => setDist(r.data)).catch(() => {});
  }, [o?.store?._id, loc?.[0], loc?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); setModal(null); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const openUrl = async (path) => {
    try { const r = await get(path); window.open(r.data.url, '_blank'); } catch (e) { toast.error(errMsg(e)); }
  };

  if (!o) return <PageLoader />;
  const { delivery, payments, refunds } = data;
  const next = (FLOW[o.status] || []).filter((s) => s !== 'cancelled');
  const canCancel = FLOW[o.status]?.includes('cancelled');
  const a = o.addressSnapshot || {};
  const paidOnline = o.paymentMethod === 'online' && ['paid', 'partially_refunded'].includes(o.paymentStatus);
  const refundable = payments.some((p) => p.status === 'paid') && o.paymentStatus !== 'refunded';

  return (
    <>
      <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"><ArrowLeft className="h-4 w-4" />Orders</Link>
      <PageHeader title={<span className="flex items-center gap-3">Order {o.number} <StatusPill s={o.status} /></span>} subtitle={`Placed ${dateTime(o.createdAt)} · ${o.store?.name}`}
        actions={can('orders.write') && <>
          {next.map((s) => <button key={s} className="btn-primary" disabled={busy} onClick={() => (s === 'out_for_delivery' && !delivery ? toast.error('Assign a delivery partner first') : act(() => patch(`/orders/${id}/status`, { status: s }), `Marked ${s.replace(/_/g, ' ')}`))}><CheckCircle2 className="h-4 w-4" />Mark {s.replace(/_/g, ' ')}</button>)}
          {canCancel && <button className="btn-danger" onClick={() => setModal({ type: 'cancel', note: '' })}><XCircle className="h-4 w-4" />Cancel</button>}
        </>} />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Section title={`Items (${o.items.length})`}>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-stone-100">
                {o.items.map((i) => (
                  <tr key={i._id}><td className="py-2.5"><div className="flex items-center gap-3"><Thumb src={i.image} /><div><p className="font-medium">{i.name}</p><p className="text-xs text-stone-500">{i.label} · GST {i.taxPercent || 0}%</p></div></div></td>
                    <td className="td text-right text-stone-500">{rupees(i.price)} × {i.quantity}</td><td className="py-2.5 text-right font-semibold">{rupees(i.total)}</td></tr>
                ))}
              </tbody>
            </table>
            <div className="ml-auto mt-4 max-w-xs space-y-1.5 border-t border-stone-100 pt-4 text-sm">
              <div className="flex justify-between"><span className="text-stone-500">Subtotal</span><span>{rupees(o.subtotal)}</span></div>
              {o.discount > 0 && <div className="flex justify-between text-brand-700"><span>Coupon {o.coupon?.code}</span><span>−{rupees(o.discount)}</span></div>}
              <div className="flex justify-between"><span className="text-stone-500">Delivery</span><span>{rupees(o.deliveryCharge)}</span></div>
              <div className="flex justify-between"><span className="text-stone-500">Tax (incl.)</span><span>{rupees(o.tax)}</span></div>
              <div className="flex justify-between border-t border-stone-100 pt-2 text-base font-bold"><span>Total</span><span>{rupees(o.total)}</span></div>
            </div>
          </Section>

          <Section title="Delivery" actions={can('orders.assign') && ['accepted', 'processing', 'ready'].includes(o.status) && <button className="btn-ghost py-1.5" onClick={() => setModal({ type: 'assign' })}><Truck className="h-4 w-4" />{delivery ? 'Reassign' : 'Assign driver'}</button>}>
            {delivery ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="font-semibold">{delivery.driver?.name}</p><p className="text-sm text-stone-500">{delivery.driver?.mobile}</p></div>
                <StatusPill s={delivery.status} />
                <div className="text-xs text-stone-500">Assigned {dateTime(delivery.assignedAt)}{delivery.pickedUpAt && <><br />Picked {dateTime(delivery.pickedUpAt)}</>}{delivery.deliveredAt && <><br />Delivered {dateTime(delivery.deliveredAt)}</>}</div>
              </div>
            ) : <p className="text-sm text-stone-500">No delivery partner assigned yet. Order must be accepted first.</p>}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-4">
              {o.slot && <Badge tone="sky">Slot {o.slot.date} {o.slot.start}–{o.slot.end}</Badge>}
              {o.deliveryTime?.from && <Badge tone="violet">ETA {dateTime(o.deliveryTime.from)} – {new Date(o.deliveryTime.to).toLocaleTimeString('en-IN', { timeStyle: 'short' })}</Badge>}
              {can('orders.write') && !['delivered', 'completed', 'cancelled', 'payment_failed'].includes(o.status) && <button className="btn-ghost py-1" onClick={() => setModal({ type: 'time', from: toDateTime(o.deliveryTime?.from || Date.now() + 3600e3), to: toDateTime(o.deliveryTime?.to || Date.now() + 7200e3), reason: '' })}><Clock className="h-4 w-4" />Change time</button>}
              {delivery?.proofKey && <button className="btn-ghost py-1" onClick={() => openUrl(`/orders/${id}/proof`)}><ImageIcon className="h-4 w-4" />Delivery proof</button>}
              {delivery?.status === 'delivered' && can('payments.write') && <button className="btn-ghost py-1" onClick={() => setModal({ type: 'earning', amount: 3000 })}><IndianRupee className="h-4 w-4" />Driver earning</button>}
            </div>
          </Section>

          <Section title="History">
            <ol className="relative ml-2 border-l-2 border-stone-100">
              {[...o.statusHistory].reverse().map((h, i) => (
                <li key={i} className="mb-4 ml-4"><span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand-500" />
                  <StatusPill s={h.status} /> {h.note && <span className="text-sm text-stone-600">— {h.note}</span>}<p className="text-xs text-stone-400">{dateTime(h.at)}</p></li>
              ))}
            </ol>
            {o.deliveryTimeHistory?.length > 0 && <div className="mt-2 border-t border-stone-100 pt-3 text-xs text-stone-500">{o.deliveryTimeHistory.map((h, i) => <p key={i}>Time changed to {dateTime(h.from)} {h.reason && `(${h.reason})`} · {dateTime(h.at)}</p>)}</div>}
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Customer">
            <p className="font-semibold">{o.user?.name || a.name}</p>
            <a href={`tel:${a.mobile || o.user?.mobile}`} className="mt-1 flex items-center gap-1.5 text-sm text-brand-700"><Phone className="h-4 w-4" />{a.mobile || o.user?.mobile}</a>
            <div className="mt-4 rounded-xl bg-stone-50 p-3 text-sm"><p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" /><span>{a.line1}{a.landmark && `, ${a.landmark}`}{a.state && `, ${a.state}`} – {a.pincode}</span></p></div>
            {loc && <div className="mt-3 flex flex-wrap items-center gap-2">
              <a target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${loc[1]},${loc[0]}`} className="btn-ghost py-1.5"><Navigation className="h-4 w-4" />Directions</a>
              {dist && <Badge tone="sky">{(dist.distanceMeters / 1000).toFixed(1)} km · {Math.round(dist.durationSeconds / 60)} min from branch{dist.source !== 'google' && ' (est.)'}</Badge>}
            </div>}
          </Section>

          <Section title="Payment">
            <div className="flex items-center justify-between"><span className="text-sm font-semibold uppercase">{o.paymentMethod}{o.channel === 'vendor' && <span className="badge ml-2 bg-amber-100 text-amber-800">Bulk vendor</span>}</span><StatusPill s={o.paymentStatus} /></div>
            {payments.map((p) => <div key={p._id} className="mt-3 flex justify-between text-sm"><span className="text-stone-500">{p.razorpayPaymentId || p.method} · <StatusPill s={p.status} /></span><span>{rupees(p.amount)}</span></div>)}
            {refunds.length > 0 && <div className="mt-4 border-t border-stone-100 pt-3"><p className="label">Refunds</p>{refunds.map((r) => <div key={r._id} className="mb-1.5"><div className="flex justify-between text-sm"><StatusPill s={r.status} /><span>{rupees(r.amount)} → {r.destination === 'original' ? 'razorpay' : r.destination}{r.couponCode && ` ${r.couponCode}`}</span></div>{r.items?.length > 0 && <p className="text-xs text-stone-500">{r.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</p>}</div>)}</div>}
            {refundable && can('payments.write') && <button className="btn-ghost mt-4 w-full" onClick={() => setModal({ type: 'refund', qty: {}, amount: null, reason: '', destination: paidOnline ? 'original' : 'wallet' })}><Undo2 className="h-4 w-4" />Create refund</button>}
          </Section>

          <Section title="Invoice">
            {o.invoiceNumber ? <p className="mb-3 text-sm">#{o.invoiceNumber}</p> : <p className="mb-3 text-sm text-stone-500">Generated after delivery.</p>}
            <div className="flex gap-2">
              {o.invoiceKey && <button className="btn-ghost flex-1" onClick={() => openUrl(`/orders/${id}/invoice`)}><FileText className="h-4 w-4" />Download</button>}
              {['delivered', 'completed'].includes(o.status) && can('orders.write') && <button className="btn-ghost flex-1" onClick={() => act(() => post(`/orders/${id}/invoice`), 'Invoice queued')}>Regenerate</button>}
            </div>
          </Section>
        </div>
      </div>

      <Modal open={modal?.type === 'cancel'} onClose={() => setModal(null)} title="Cancel order"
        footer={<><button className="btn-ghost" onClick={() => setModal(null)}>Back</button><button className="btn bg-red-600 text-white" disabled={busy} onClick={() => act(() => patch(`/orders/${id}/status`, { status: 'cancelled', note: modal.note || undefined, refundTo: modal.refundTo || undefined }), 'Order cancelled')}>Cancel order</button></>}>
        {refundable && can('payments.write') && (
          <Field label="Refund to" hint="Wallet and coupon are given at once. Razorpay: send it from Refunds.">
            <select className="input mb-3" value={modal?.refundTo || ''} onChange={(e) => setModal({ ...modal, refundTo: e.target.value })}>
              <option value="">Default ({paidOnline ? 'Razorpay' : 'wallet'})</option>
              {paidOnline && <option value="original">Razorpay (original payment)</option>}
              <option value="wallet">Customer wallet</option>
              {o.channel !== 'vendor' && <option value="coupon">Coupon code</option>}
            </select>
          </Field>
        )}
        {o.paymentMethod === 'credit' && <p className="mb-3 text-sm text-stone-500">Credit order: cancelling frees the vendor's credit limit.</p>}
        <Field label="Reason"><textarea className="input" rows={3} value={modal?.note || ''} onChange={(e) => setModal({ ...modal, note: e.target.value })} /></Field>
      </Modal>
      {modal?.type === 'assign' && <AssignModal order={o} busy={busy} onClose={() => setModal(null)} onAssign={(driver) => act(() => post(`/orders/${id}/assign`, { driver }), 'Driver assigned')} />}
      <Modal open={modal?.type === 'time'} onClose={() => setModal(null)} title="Change delivery time"
        footer={<><button className="btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={() => act(() => patch(`/orders/${id}/delivery-time`, { from: new Date(modal.from).toISOString(), to: new Date(modal.to).toISOString(), reason: modal.reason || undefined }), 'Time updated, customer notified')}>Save</button></>}>
        {modal?.type === 'time' && <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From"><input type="datetime-local" className="input" value={modal.from} onChange={(e) => setModal({ ...modal, from: e.target.value })} /></Field>
          <Field label="To"><input type="datetime-local" className="input" value={modal.to} onChange={(e) => setModal({ ...modal, to: e.target.value })} /></Field>
          <Field label="Reason" className="sm:col-span-2"><input className="input" value={modal.reason} onChange={(e) => setModal({ ...modal, reason: e.target.value })} /></Field>
        </div>}
      </Modal>
      <Modal open={modal?.type === 'refund'} onClose={() => setModal(null)} title="Create refund"
        footer={<><button className="btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={() => {
          const items = Object.entries(modal.qty).filter(([, n]) => n > 0).map(([variant, quantity]) => ({ variant, quantity }));
          act(() => post('/refunds', { order: id, reason: modal.reason, destination: modal.destination, ...(items.length ? { items } : { amount: modal.amount }) }), 'Refund requested — approve it in Refunds');
        }}>Create</button></>}>
        {modal?.type === 'refund' && <div className="space-y-4">
          <div>
            <p className="label">Refund by item (amount is calculated)</p>
            {o.items.map((i) => (
              <div key={i.variant} className="flex items-center justify-between gap-3 py-1 text-sm">
                <span className="min-w-0 flex-1 truncate">{i.name} {i.label} × {i.quantity}</span>
                <input type="number" min="0" max={i.quantity} className="input w-20" placeholder="0" value={modal.qty[i.variant] || ''} onChange={(e) => setModal({ ...modal, qty: { ...modal.qty, [i.variant]: Math.min(i.quantity, Math.max(0, Math.floor(Number(e.target.value) || 0))) } })} />
              </div>
            ))}
          </div>
          {!Object.values(modal.qty).some(Boolean) && <Field label="Or a custom amount"><MoneyInput value={modal.amount} onChange={(v) => setModal({ ...modal, amount: v })} /></Field>}
          <Field label="Send money to">
            <select className="input" value={modal.destination} onChange={(e) => setModal({ ...modal, destination: e.target.value })}>
              {paidOnline && <option value="original">Razorpay (original payment)</option>}
              <option value="wallet">Customer wallet</option>
              {o.channel !== 'vendor' && <option value="coupon">Coupon code</option>}
            </select>
          </Field>
          <Field label="Reason"><input className="input" value={modal.reason} onChange={(e) => setModal({ ...modal, reason: e.target.value })} /></Field>
        </div>}
      </Modal>
      <Modal open={modal?.type === 'earning'} onClose={() => setModal(null)} title="Add driver earning"
        footer={<><button className="btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={() => act(() => post(`/orders/${id}/earning`, { amount: modal.amount }), 'Earning added')}>Add</button></>}>
        {modal?.type === 'earning' && <Field label="Amount"><MoneyInput value={modal.amount} onChange={(v) => setModal({ ...modal, amount: v })} /></Field>}
      </Modal>
    </>
  );
}

function AssignModal({ order, onClose, onAssign, busy }) {
  const { data } = useFetch('/drivers', { store: order.store._id, isVerified: 'true', limit: 100 });
  const [pick, setPick] = useState(null);
  const loc = order.addressSnapshot?.location?.coordinates;
  return (
    <Modal open onClose={onClose} title="Assign delivery partner"
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!pick || busy} onClick={() => onAssign(pick)}>{busy && <Spinner className="h-4 w-4 text-white" />}Assign</button></>}>
      {!data ? <PageLoader /> : !data.length ? <Empty text="No verified drivers in this branch" /> : (
        <div className="space-y-2">
          {data.map((d) => (
            <button key={d._id} disabled={!d.isOnline} onClick={() => setPick(d.user._id)} className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition disabled:opacity-50 ${pick === d.user._id ? 'border-brand-600 bg-brand-50' : 'border-stone-200 hover:bg-stone-50'}`}>
              <div><p className="font-semibold">{d.user?.name}</p><p className="text-xs text-stone-500">{d.user?.mobile} · {d.vehicleType} {d.vehicleNumber}</p></div>
              {d.isOnline ? <Badge tone="green">Online</Badge> : <Badge>Offline</Badge>}
            </button>
          ))}
          {!loc && <p className="text-xs text-stone-400">Only online drivers can be assigned.</p>}
        </div>
      )}
    </Modal>
  );
}

/* ---------- Manual order (COD) ---------- */

export function NewOrder() {
  const nav = useNavigate();
  const [f, setF] = useState({ mobile: '', address: { name: '', line1: '', landmark: '', state: '', pincode: '' }, items: [{ variant: null, quantity: 1 }], slot: null, coupon: '' });
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(false);
  const setA = (k, v) => setF({ ...f, address: { ...f.address, [k]: v } });
  useEffect(() => {
    if (!/^\d{6}$/.test(f.address.pincode)) { setCheck(null); return; }
    pub('/customer/serviceability', { pincode: f.address.pincode }).then((r) => setCheck(r.data)).catch(() => setCheck(null));
  }, [f.address.pincode]);

  const submit = async () => {
    setBusy(true);
    try {
      const o = await post('/orders', {
        mobile: f.mobile, address: { ...f.address, landmark: f.address.landmark || undefined, state: f.address.state || undefined },
        items: f.items.filter((i) => i.variant).map((i) => ({ variant: i.variant, quantity: Number(i.quantity) })),
        slot: f.slot || undefined, coupon: f.coupon || undefined,
      });
      toast.success(`Order ${o.number} created`);
      nav(`/orders/${o._id}`);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"><ArrowLeft className="h-4 w-4" />Orders</Link>
      <PageHeader title="Manual order (COD)" subtitle="For phone / WhatsApp orders. Customer account is created if new." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Customer & address">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mobile *"><input className="input" maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label="Name *"><input className="input" value={f.address.name} onChange={(e) => setA('name', e.target.value)} /></Field>
            <Field label="Search address (Google)" className="sm:col-span-2"><AddressSearch onPick={(a) => setF((cur) => ({ ...cur, address: { ...cur.address, line1: a.address || cur.address.line1, state: a.state || cur.address.state, pincode: a.pincode || cur.address.pincode } }))} /></Field>
            <Field label="Address line *" className="sm:col-span-2"><textarea rows={2} className="input" value={f.address.line1} onChange={(e) => setA('line1', e.target.value)} /></Field>
            <Field label="Landmark"><input className="input" value={f.address.landmark} onChange={(e) => setA('landmark', e.target.value)} /></Field>
            <Field label="State"><input className="input" value={f.address.state} onChange={(e) => setA('state', e.target.value)} /></Field>
            <Field label="PIN code *" hint={check ? (check.serviceable ? `✓ Delivered by ${check.store.name} · delivery ${rupees(check.deliveryCharge)}` : '✗ Not serviceable') : ''}><input className="input" maxLength={6} value={f.address.pincode} onChange={(e) => setA('pincode', e.target.value.replace(/\D/g, ''))} /></Field>
          </div>
        </Section>
        <Section title="Items">
          <div className="space-y-2">
            {f.items.map((it, i) => (
              <div key={i} className="flex gap-2">
                <div className="flex-1"><RefSelect endpoint="/variants" label={variantLabel} params={{ isActive: 'true' }} value={it.variant} onChange={(v) => setF({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, variant: v } : x)) })} /></div>
                <input type="number" min={1} max={50} className="input w-20" value={it.quantity} onChange={(e) => setF({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)) })} />
                <button className="icon-btn" onClick={() => setF({ ...f, items: f.items.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <button className="btn-ghost py-1.5" onClick={() => setF({ ...f, items: [...f.items, { variant: null, quantity: 1 }] })}><Plus className="h-4 w-4" />Add item</button>
          </div>
          <div className="mt-5 grid gap-4 border-t border-stone-100 pt-4 sm:grid-cols-2">
            <Field label="Delivery slot"><RefSelect endpoint="/delivery-slots" params={{ date: new Date().toLocaleDateString('en-CA'), isActive: 'true', ...(check?.store && { store: check.store.id }) }} label={(s) => `${s.date} ${s.start}–${s.end} (${s.booked}/${s.capacity})`} value={f.slot} onChange={(v) => setF({ ...f, slot: v })} /></Field>
            <Field label="Coupon code"><input className="input uppercase" value={f.coupon} onChange={(e) => setF({ ...f, coupon: e.target.value.toUpperCase() })} /></Field>
          </div>
          <button className="btn-primary mt-6 w-full py-3" disabled={busy} onClick={submit}>{busy && <Spinner className="h-4 w-4 text-white" />}Place COD order</button>
          <p className="mt-2 text-center text-xs text-stone-400">Prices, stock and coupon are verified by the server.</p>
        </Section>
      </div>
    </>
  );
}
