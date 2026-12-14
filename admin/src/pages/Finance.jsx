import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, X, Send, CheckCheck } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import { Money, StatusPill, When, Person, Badge } from '../components/cells.jsx';
import { patch, post, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function Payments() {
  return (
    <ResourcePage title="Payments" subtitle="Online (Razorpay) and COD collections." endpoint="/payments" perm="payments" itemName="payment" canCreate={false} canEdit={false} canDelete={false}
      filters={[{ key: 'status', label: 'All status', options: ['created', 'paid', 'failed'] }, { key: 'method', label: 'All methods', options: ['online', 'cod'] }]}
      columns={[
        { label: 'Order', render: (r) => (r.order ? <Link onClick={(e) => e.stopPropagation()} className="font-mono text-xs font-semibold text-brand-700 hover:underline" to={`/orders/${r.order._id}`}>{r.order.number}</Link> : '—') },
        { label: 'Customer', render: (r) => <Person u={r.user} /> },
        { label: 'Method', render: (r) => <Badge>{r.method}</Badge> },
        { label: 'Amount', render: (r) => <Money v={r.amount} /> },
        { label: 'Status', render: (r) => <StatusPill s={r.status} /> },
        { label: 'Razorpay', render: (r) => <span className="font-mono text-xs text-stone-500">{r.razorpayPaymentId || r.razorpayOrderId || '—'}</span> },
        { label: 'Date', render: (r) => <When v={r.createdAt} /> },
      ]} />
  );
}

export function Refunds() {
  const { can } = useAuth();
  const write = can('payments.write');
  const run = async (fn, msg, reload) => { try { await fn(); toast.success(msg); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const [to, setTo] = useState({}); // refund id -> destination picked by staff
  const pick = (r) => to[r._id] || r.destination;
  return (
    <ResourcePage title="Refunds" subtitle="Pick where the money goes, then approve. Wallet and coupon are given at once; Razorpay: approve, then send." endpoint="/refunds" perm="payments" itemName="refund" canCreate={false} canEdit={false} canDelete={false} search={false}
      filters={[{ key: 'status', label: 'All status', options: ['requested', 'approved', 'rejected', 'initiated', 'refunded'] }]}
      rowActions={(r, reload) => write && <>
        {r.status === 'approved' && pick(r) !== r.destination && <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => run(() => patch(`/refunds/${r._id}`, { status: 'approved', destination: pick(r) }), 'Refund method changed', reload)}>Apply</button>}
        {r.status === 'requested' && <>
          <button title="Approve" className="icon-btn hover:text-brand-700" onClick={() => run(() => patch(`/refunds/${r._id}`, { status: 'approved', destination: pick(r) }), 'Approved', reload)}><Check className="h-4 w-4" /></button>
          <button title="Reject" className="icon-btn hover:text-red-600" onClick={() => run(() => patch(`/refunds/${r._id}`, { status: 'rejected' }), 'Rejected', reload)}><X className="h-4 w-4" /></button>
        </>}
        {r.status === 'approved' && r.destination === 'original' && pick(r) === 'original' && r.payment?.razorpayPaymentId && <button title="Refund via Razorpay" className="btn-primary px-3 py-1.5 text-xs" onClick={() => run(() => post(`/refunds/${r._id}/initiate`), 'Refund sent to Razorpay', reload)}><Send className="h-3.5 w-3.5" />Razorpay</button>}
        {r.destination === 'original' && pick(r) === 'original' && ['approved', 'initiated'].includes(r.status) && <button title="Mark refunded (manual / UPI)" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => run(() => post(`/refunds/${r._id}/complete`), 'Marked refunded', reload)}><CheckCheck className="h-3.5 w-3.5" />Done</button>}
      </>}
      columns={[
        { label: 'Order', render: (r) => (r.order ? <Link className="font-mono text-xs font-semibold text-brand-700 hover:underline" to={`/orders/${r.order._id}`}>{r.order.number}</Link> : '—') },
        { label: 'Customer', render: (r) => <Person u={r.user} /> },
        { label: 'Amount', render: (r) => <Money v={r.amount} /> },
        { label: 'Items', render: (r) => <span className="text-stone-600">{r.items?.length ? r.items.map((i) => `${i.name} × ${i.quantity}`).join(', ') : 'Amount / full order'}</span> },
        { label: 'To', render: (r) => (write && ['requested', 'approved'].includes(r.status) ? (
          <select aria-label="Refund to" className="input w-32 py-1.5 text-xs" value={pick(r)} onClick={(e) => e.stopPropagation()} onChange={(e) => setTo({ ...to, [r._id]: e.target.value })}>
            {r.payment?.razorpayPaymentId && <option value="original">Razorpay</option>}
            <option value="wallet">Wallet</option>
            {r.order?.channel !== 'vendor' && <option value="coupon">Coupon code</option>}
          </select>
        ) : <><Badge>{r.destination === 'original' ? 'razorpay' : r.destination}</Badge>{r.couponCode && <p className="font-mono text-xs font-semibold">{r.couponCode}</p>}</>) },
        { label: 'Reason', render: (r) => <span className="text-stone-600">{r.reason || '—'}</span> },
        { label: 'Status', render: (r) => <StatusPill s={r.status} /> },
        { label: 'Gateway', render: (r) => <span className="font-mono text-xs text-stone-500">{r.gatewayRefundId || '—'}</span> },
        { label: 'Date', render: (r) => <When v={r.createdAt} /> },
      ]} />
  );
}
