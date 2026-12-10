'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Headphones, Plus, Send, ArrowLeft, Phone, Mail, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { get, post } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { ago, dateTime, telHref } from '@/lib/format';
import { PageSpinner, Empty, Spinner, Field } from '@/components/ui';

const TONE = { open: 'bg-amber-50 text-amber-800', in_progress: 'bg-sky-50 text-sky-800', closed: 'bg-stone-100 text-stone-600' };

export default function SupportView() {
  const { user, site } = useApp();
  const params = useSearchParams();
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(Boolean(params.get('order')));
  const [form, setForm] = useState({ subject: params.get('order') ? 'Help with my order' : '', message: '' });
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const c = site.contact || {};

  const load = useCallback(() => get('/tickets').then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  const openTicket = useCallback(async (id) => { try { setOpen(await get(`/tickets/${id}`)); } catch (e) { toast.error(e.message); } }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [open?.messages?.length]);
  useEffect(() => {
    const s = getSocket(); if (!s) return undefined;
    const on = (p) => { load(); if (open && p.ticketId === open._id) openTicket(open._id); };
    s.on('ticket:reply', on); return () => s.off('ticket:reply', on);
  }, [load, open, openTicket]);

  const create = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const t = await post('/tickets', { subject: form.subject, message: form.message, ...(params.get('order') && { order: params.get('order') }) });
      toast.success('Ticket raised — we will reply soon'); setCreating(false); setForm({ subject: '', message: '' }); load(); setOpen(t);
    } catch (er) { toast.error(er.message); } finally { setBusy(false); }
  };
  const send = async (e) => {
    e.preventDefault(); if (!reply.trim()) return; setBusy(true);
    try { setOpen(await post(`/tickets/${open._id}/reply`, { text: reply.trim() })); setReply(''); load(); }
    catch (er) { toast.error(er.message); } finally { setBusy(false); }
  };

  if (!rows) return <PageSpinner />;

  if (open) return (
    <div className="card flex h-[70vh] flex-col overflow-hidden">
      <div className="flex items-center gap-3 border-b border-stone-100 p-4"><button onClick={() => setOpen(null)}><ArrowLeft className="h-5 w-5" /></button><div className="min-w-0 flex-1"><p className="truncate font-bold">{open.subject}</p><p className="text-xs text-stone-500">Opened {dateTime(open.createdAt)}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[open.status]}`}>{open.status.replace('_', ' ')}</span></div>
      <div className="flex-1 space-y-3 overflow-y-auto bg-stone-50 p-4">
        {open.messages?.map((m, i) => {
          const mine = String(m.sender?._id || m.sender) === String(user?._id);
          return <div key={i} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${mine ? 'bg-brand-700 text-white' : 'bg-white shadow-sm'}`}>{!mine && <p className="mb-0.5 text-xs font-semibold text-brand-700">Support</p>}<p className="whitespace-pre-wrap">{m.text}</p><p className={`mt-1 text-[11px] ${mine ? 'text-brand-100' : 'text-stone-400'}`}>{ago(m.at)}</p></div></div>;
        })}
        <div ref={endRef} />
      </div>
      {open.status === 'closed' ? <p className="p-4 text-center text-sm text-stone-500">This ticket is closed. Raise a new one if you still need help.</p> : (
        <form onSubmit={send} className="flex gap-2 border-t border-stone-100 p-3"><input className="input" placeholder="Type your message…" value={reply} onChange={(e) => setReply(e.target.value)} /><button className="btn-primary px-4" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}</button></form>)}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {c.phones?.[0] && <a href={telHref(c.phones[0])} className="card flex items-center gap-3 p-4 hover:shadow-md"><Phone className="h-5 w-5 text-brand-700" /><div><p className="text-xs text-stone-500">Call us</p><p className="font-semibold">{c.phones[0]}</p></div></a>}
        {c.whatsapp && <a href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener" className="card flex items-center gap-3 p-4 hover:shadow-md"><MessageCircle className="h-5 w-5 text-brand-700" /><div><p className="text-xs text-stone-500">WhatsApp</p><p className="font-semibold">Chat with us</p></div></a>}
        {c.supportEmail && <a href={`mailto:${c.supportEmail}`} className="card flex items-center gap-3 p-4 hover:shadow-md"><Mail className="h-5 w-5 text-brand-700" /><div className="min-w-0"><p className="text-xs text-stone-500">Email</p><p className="truncate font-semibold">{c.supportEmail}</p></div></a>}
      </div>
      <div className="flex items-center justify-between"><h1 className="text-xl font-bold">Support tickets</h1>{!creating && <button className="btn-primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New ticket</button>}</div>
      {creating && (
        <form onSubmit={create} className="card space-y-4 p-5">
          {params.get('order') && <p className="chip">Linked to your order</p>}
          <Field label="Subject"><input className="input" required minLength={3} maxLength={150} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <Field label="Describe the issue"><textarea className="input min-h-28" required minLength={2} maxLength={2000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></Field>
          <div className="flex gap-3"><button type="button" className="btn-outline" onClick={() => setCreating(false)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}Submit</button></div>
        </form>)}
      {!rows.length && !creating ? <div className="card"><Empty icon={Headphones} title="No tickets yet" text="Facing an issue? Raise a ticket and our team will help." /></div> : (
        <div className="card divide-y divide-stone-100">{rows.map((t) => (
          <button key={t._id} onClick={() => openTicket(t._id)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-stone-50">
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{t.subject}</p><p className="truncate text-sm text-stone-500">{t.messages?.at(-1)?.text}</p></div>
            <div className="text-right"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[t.status]}`}>{t.status.replace('_', ' ')}</span><p className="mt-1 text-xs text-stone-400">{ago(t.updatedAt)}</p></div>
          </button>))}
        </div>)}
    </div>
  );
}
