import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ImagePlus, Reply, Send, Star, X } from 'lucide-react';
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
  const [file, setFile] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const fileRef = useRef(null);
  const d = t.data;
  const close = () => { setText(''); setFile(null); setReplyTo(null); onClose(); };
  const reply = async () => {
    if (!text.trim() && !file) return;
    setBusy(true);
    const body = new FormData();
    if (text.trim()) body.append('text', text.trim());
    if (replyTo) body.append('replyTo', replyTo._id);
    if (file) body.append('file', file);
    try { await post(`/tickets/${id}/reply`, body); setText(''); setFile(null); setReplyTo(null); t.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const setStatus = async (status) => { try { await patch(`/tickets/${id}/status`, { status }); t.reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Drawer open={Boolean(id)} onClose={close} title={d?.subject || 'Ticket'}>
      {!d || d._id !== id ? <PageLoader /> : (
        <div className="flex h-full flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div className="text-sm"><p className="font-semibold">{d.user?.name}</p><p className="text-stone-500">{d.user?.mobile}</p>{d.order && <Link to={`/orders/${d.order._id}`} className="text-xs text-brand-700 hover:underline">Order {d.order.number}</Link>}</div>
            {can('support.write') && <select className="input w-auto" value={d.status} onChange={(e) => setStatus(e.target.value)}>{['open', 'in_progress', 'closed'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>}
          </div>
          <div className="flex-1 space-y-3">
            {d.messages.map((m) => {
              const mine = m.sender?._id !== d.user?._id;
              const quoted = m.replyTo && d.messages.find((x) => x._id === m.replyTo);
              return (
                <div key={m._id} className={`flex items-center gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${mine ? 'rounded-br-sm bg-brand-700 text-white' : 'rounded-bl-sm bg-stone-100'}`}>
                    {quoted && <p className={`mb-1.5 line-clamp-2 rounded-lg border-l-4 px-2 py-1 text-xs ${mine ? 'border-brand-100 bg-white/15' : 'border-brand-700 bg-white'}`}>{quoted.text}</p>}
                    {m.image && <a href={m.image} target="_blank" rel="noreferrer"><img src={m.image} alt="Attachment" className="mb-1 max-h-60 rounded-xl" /></a>}
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    <p className={`mt-1 text-[10px] ${mine ? 'text-brand-100' : 'text-stone-400'}`}>{mine ? (m.sender?.name || user?.name) : 'Customer'} · {dateTime(m.at)}</p>
                  </div>
                  {can('support.write') && d.status !== 'closed' && <button type="button" className="icon-btn shrink-0" aria-label="Reply to this message" onClick={() => setReplyTo(m)}><Reply className="h-4 w-4" /></button>}
                </div>
              );
            })}
          </div>
          {can('support.write') && d.status !== 'closed' && (
            <div className="sticky bottom-0 mt-4 space-y-2 bg-white pt-2">
              {replyTo && <div className="flex items-center gap-2 rounded-lg border-l-4 border-brand-700 bg-stone-100 px-3 py-1.5 text-xs"><span className="min-w-0 flex-1 truncate">{replyTo.text}</span><button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)}><X className="h-4 w-4" /></button></div>}
              {file && <div className="flex items-center gap-2 rounded-lg bg-stone-100 px-3 py-1.5 text-xs"><span className="min-w-0 flex-1 truncate">📷 {file.name}</span><button type="button" aria-label="Remove photo" onClick={() => setFile(null)}><X className="h-4 w-4" /></button></div>}
              <div className="flex gap-2">
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ''; }} />
                <button type="button" className="btn-ghost" aria-label="Attach photo" onClick={() => fileRef.current?.click()}><ImagePlus className="h-4 w-4" /></button>
                <textarea rows={2} className="input" placeholder="Type reply…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) reply(); }} />
                <button className="btn-primary" aria-label="Send" disabled={busy} onClick={reply}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Send className="h-4 w-4" />}</button>
              </div>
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
