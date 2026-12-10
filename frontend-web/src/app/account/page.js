'use client';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Bell, MapPin, Trash2 } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { patch, del } from '@/lib/api';
import { Field, Spinner, Modal } from '@/components/ui';

export default function ProfilePage() {
  const { user, setUser, logout, location, setLocOpen } = useApp();
  const [f, setF] = useState({ name: '', email: '' });
  const [busy, setBusy] = useState(false);
  const [perm, setPerm] = useState('default');
  const [delOpen, setDelOpen] = useState(false);
  useEffect(() => { if (user) setF({ name: user.name || '', email: user.email || '' }); }, [user]);
  useEffect(() => { if ('Notification' in window) setPerm(Notification.permission); else setPerm('unsupported'); }, []);

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const u = await patch('/me', { name: f.name.trim(), ...(f.email.trim() && { email: f.email.trim() }) }); setUser(u); toast.success('Profile updated'); }
    catch (er) { toast.error(er.message); } finally { setBusy(false); }
  };
  const askNotif = async () => { const p = await Notification.requestPermission(); setPerm(p); if (p === 'granted') new Notification('Notifications enabled', { body: 'We will alert you about your orders.' }); };
  const remove = async () => {
    setBusy(true);
    try { await del('/me'); toast.success('Account deleted'); logout(); } catch (er) { toast.error(er.message); } finally { setBusy(false); setDelOpen(false); }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={save} className="card space-y-4 p-6">
        <h1 className="text-xl font-bold">Profile</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><input className="input" required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Mobile number"><input className="input bg-stone-50" value={`+91 ${user?.mobile || ''}`} disabled /></Field>
          <Field label="Email (for invoices & offers)" className="sm:col-span-2"><input type="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        </div>
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}Save changes</button>
      </form>

      <div className="card divide-y divide-stone-100">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-3"><Bell className="h-5 w-5 text-brand-700" /><div><p className="font-semibold">Browser notifications</p><p className="text-sm text-stone-500">{perm === 'granted' ? 'Enabled — you will get order alerts' : perm === 'denied' ? 'Blocked — allow it from your browser site settings' : perm === 'unsupported' ? 'Not supported in this browser' : 'Get alerts when your order status changes'}</p></div></div>
          {perm === 'default' && <button onClick={askNotif} className="btn-outline">Enable</button>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-3"><MapPin className="h-5 w-5 text-brand-700" /><div><p className="font-semibold">Delivery location</p><p className="text-sm text-stone-500">{location?.label || 'Not set'}</p></div></div>
          <button onClick={() => setLocOpen(true)} className="btn-outline">Change</button>
        </div>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div><p className="font-semibold text-red-700">Delete account</p><p className="text-sm text-stone-500">Removes your profile, addresses and cart permanently.</p></div>
        <button onClick={() => setDelOpen(true)} className="btn border border-red-200 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" />Delete</button>
      </div>
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Delete your account?">
        <p className="mb-5 text-sm text-stone-500">This cannot be undone. Accounts with active orders cannot be deleted.</p>
        <div className="flex gap-3"><button className="btn-outline flex-1" onClick={() => setDelOpen(false)}>Cancel</button><button className="btn flex-1 bg-red-600 text-white" onClick={remove} disabled={busy}>Delete account</button></div>
      </Modal>
    </div>
  );
}
