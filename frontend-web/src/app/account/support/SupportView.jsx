'use client';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Headphones, Plus, Phone, Mail, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { get, post } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { ago, telHref } from '@/lib/format';
import { PageSpinner, Empty, Spinner, Field } from '@/components/ui';
import Chat from './Chat';

const TONE = { open: 'bg-amber-50 text-amber-800', in_progress: 'bg-sky-50 text-sky-800', closed: 'bg-stone-100 text-stone-600' };

export default function SupportView() {
  const { user, site } = useApp();
  const params = useSearchParams();
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(Boolean(params.get('order')));
  const [form, setForm] = useState({ subject: params.get('subject') || (params.get('order') ? 'Help with my order' : ''), message: '' });
  const [busy, setBusy] = useState(false);
  const c = site.contact || {};

  const load = useCallback(() => get('/tickets').then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  const openTicket = useCallback(async (id) => { try { setOpen(await get(`/tickets/${id}`)); } catch (e) { toast.error(e.message); } }, []);
  const linked = params.get('ticket'); // opened straight after a refund request
  useEffect(() => { if (linked) openTicket(linked); }, [linked, openTicket]);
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
  const send = async (body) => {
    try { setOpen(await post(`/tickets/${open._id}/reply`, body)); load(); return true; }
    catch (er) { toast.error(er.message); return false; }
  };

  if (!rows) return <PageSpinner />;

  if (open) return <Chat key={open._id} ticket={open} userId={user?._id} tone={TONE[open.status]} onBack={() => setOpen(null)} onSend={send} />;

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
