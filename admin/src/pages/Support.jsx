import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Send, Star } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import { StatusPill, When, Person } from '../components/cells.jsx';
import { Drawer, PageLoader, Spinner } from '../components/ui.jsx';
import { useFetch } from '../lib/hooks.js';
import { post, patch, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { dateTime } from '../lib/format.js';

export function Tickets() {
  const [open, setOpen] = useState(null);
  const [k, setK] = useState(0);
  return (
    <>
      <ResourcePage title="Support Tickets" subtitle="Customer help requests from the app." endpoint="/tickets" perm="support" itemName="ticket" canCreate={false} canEdit={false} canDelete={false} reloadKey={k}
        filters={[{ key: 'status', label: 'All status', options: ['open', 'in_progress', 'closed'] }]}
        onRowClick={(r) => setOpen(r._id)}
        columns={[
          { label: 'Subject', render: (r) => <div><p className="font-semibold">{r.subject}</p><p className="max-w-sm truncate text-xs text-stone-500">{r.messages?.at(-1)?.text}</p></div> },
          { label: 'Customer', render: (r) => <Person u={r.user} /> },
          { label: 'Order', render: (r) => r.order?.number || '—' },
          { label: 'Messages', render: (r) => r.messages?.length },
          { label: 'Status', render: (r) => <StatusPill s={r.status} /> },
          { label: 'Updated', render: (r) => <When v={r.updatedAt} /> },
        ]} />
      <TicketDrawer id={open} onClose={() => { setOpen(null); setK(k + 1); }} />
    </>
  );
}

function TicketDrawer({ id, onClose }) {
  const { user, can } = useAuth();
  const t = useFetch(id ? `/tickets/${id}` : null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const d = t.data;
  const reply = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try { await post(`/tickets/${id}/reply`, { text }); setText(''); t.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const setStatus = async (status) => { try { await patch(`/tickets/${id}/status`, { status }); t.reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Drawer open={Boolean(id)} onClose={onClose} title={d?.subject || 'Ticket'}>
      {!d || d._id !== id ? <PageLoader /> : (
        <div className="flex h-full flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div className="text-sm"><p className="font-semibold">{d.user?.name}</p><p className="text-stone-500">{d.user?.mobile}</p>{d.order && <Link to={`/orders/${d.order._id}`} className="text-xs text-brand-700 hover:underline">Order {d.order.number}</Link>}</div>
            {can('support.write') && <select className="input w-auto" value={d.status} onChange={(e) => setStatus(e.target.value)}>{['open', 'in_progress', 'closed'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>}
          </div>
          <div className="flex-1 space-y-3">
            {d.messages.map((m) => {
              const mine = m.sender?._id !== d.user?._id;
              return (
                <div key={m._id} className={`flex ${mine ? 'justify-end' : ''}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${mine ? 'rounded-br-sm bg-brand-700 text-white' : 'rounded-bl-sm bg-stone-100'}`}>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    <p className={`mt-1 text-[10px] ${mine ? 'text-brand-100' : 'text-stone-400'}`}>{mine ? (m.sender?.name || user?.name) : 'Customer'} · {dateTime(m.at)}</p>
                  </div>
                </div>
              );
            })}
          </div>
          {can('support.write') && d.status !== 'closed' && (
            <div className="sticky bottom-0 mt-4 flex gap-2 bg-white pt-2">
              <textarea rows={2} className="input" placeholder="Type reply…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) reply(); }} />
              <button className="btn-primary" disabled={busy} onClick={reply}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Send className="h-4 w-4" />}</button>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}

export function Reviews() {
  return (
    <ResourcePage title="Reviews" subtitle="Ratings given after delivery." endpoint="/reviews" perm="support" itemName="review" canCreate={false} canEdit={false} search={false}
      filters={[{ key: 'rating', label: 'All ratings', options: [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star` })) }]}
      deleteText="Review will be permanently deleted."
      columns={[
        { label: 'Rating', render: (r) => <span className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-4 w-4 ${n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-200'}`} />)}</span> },
        { label: 'Comment', render: (r) => <span className="max-w-md text-stone-700">{r.comment || '—'}</span> },
        { label: 'Product', render: (r) => r.product?.name || 'Order review' },
        { label: 'Customer', render: (r) => <Person u={r.user} /> },
        { label: 'Order', render: (r) => r.order?.number },
        { label: 'Date', render: (r) => <When v={r.createdAt} /> },
      ]} />
  );
}
