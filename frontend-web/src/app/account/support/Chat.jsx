'use client';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, ImagePlus, Reply, Send, X } from 'lucide-react';
import { ago, dateTime } from '@/lib/format';
import { Spinner } from '@/components/ui';

export default function Chat({ ticket, userId, tone, onBack, onSend }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const messages = ticket.messages || [];
  const mine = (m) => String(m.sender?._id || m.sender) === String(userId);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);
  useEffect(() => {
    if (!file) return setPreview('');
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) return toast.error('Image must be under 20 MB');
    setFile(f);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy || (!text.trim() && !file)) return;
    const body = new FormData();
    if (text.trim()) body.append('text', text.trim());
    if (replyTo) body.append('replyTo', replyTo._id);
    if (file) body.append('file', file);
    setBusy(true);
    if (await onSend(body)) { setText(''); setFile(null); setReplyTo(null); }
    setBusy(false);
  };

  const quote = (m) => (
    <>
      <b>{mine(m) ? 'You' : 'Support'}</b>
      <span className="block truncate">{m.text}</span>
    </>
  );

  return (
    <div className="card flex h-[70vh] flex-col overflow-hidden">
      <div className="flex items-center gap-3 border-b border-stone-100 p-4">
        <button onClick={onBack} aria-label="Back to tickets"><ArrowLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1"><p className="truncate font-bold">{ticket.subject}</p><p className="text-xs text-stone-500">Opened {dateTime(ticket.createdAt)}</p></div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{ticket.status.replace('_', ' ')}</span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-stone-50 p-4">
        {messages.map((m) => {
          const own = mine(m);
          const quoted = m.replyTo && messages.find((x) => x._id === m.replyTo);
          return (
            <div key={m._id} id={`msg-${m._id}`} className={`flex items-center gap-2 ${own ? 'flex-row-reverse' : ''}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${own ? 'bg-brand-700 text-white' : 'bg-white shadow-sm'}`}>
                {!own && <p className="mb-0.5 text-xs font-semibold text-brand-700">Support</p>}
                {quoted && (
                  <button type="button" onClick={() => document.getElementById(`msg-${quoted._id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })} className={`mb-1.5 block w-full rounded-lg border-l-4 px-2 py-1 text-left text-xs ${own ? 'border-brand-100 bg-white/15' : 'border-brand-700 bg-stone-100'}`}>{quote(quoted)}</button>
                )}
                {m.image && <a href={m.image} target="_blank" rel="noopener noreferrer"><img src={m.image} alt="Attachment" className="mb-1 max-h-60 rounded-xl" /></a>}
                <p className="whitespace-pre-wrap break-words">{m.text}</p>
                <p className={`mt-1 text-[11px] ${own ? 'text-brand-100' : 'text-stone-400'}`}>{ago(m.at)}</p>
              </div>
              {ticket.status !== 'closed' && (
                <button type="button" aria-label="Reply to this message" onClick={() => { setReplyTo(m); inputRef.current?.focus(); }} className="shrink-0 rounded-full p-2 text-stone-400 hover:bg-white hover:text-brand-700"><Reply className="h-4 w-4" /></button>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {ticket.status === 'closed' ? <p className="p-4 text-center text-sm text-stone-500">This ticket is closed. Raise a new one if you still need help.</p> : (
        <form onSubmit={submit} className="space-y-2 border-t border-stone-100 p-3">
          {replyTo && (
            <div className="flex items-center gap-2 rounded-lg border-l-4 border-brand-700 bg-stone-100 px-3 py-1.5 text-xs">
              <div className="min-w-0 flex-1">{quote(replyTo)}</div>
              <button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)}><X className="h-4 w-4" /></button>
            </div>
          )}
          {preview && (
            <div className="relative inline-block">
              <img src={preview} alt="Selected" className="h-20 rounded-lg" />
              <button type="button" aria-label="Remove photo" onClick={() => setFile(null)} className="absolute -right-2 -top-2 rounded-full bg-stone-900 p-1 text-white"><X className="h-3 w-3" /></button>
            </div>
          )}
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
            <button type="button" aria-label="Attach photo" onClick={() => fileRef.current?.click()} className="btn-outline px-3"><ImagePlus className="h-4 w-4" /></button>
            <input ref={inputRef} className="input min-w-0" placeholder="Type your message…" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn-primary px-4" aria-label="Send" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}</button>
          </div>
        </form>
      )}
    </div>
  );
}
