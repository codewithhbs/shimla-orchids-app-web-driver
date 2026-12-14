'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { Ban, Store } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { post } from '@/lib/api';
import { Spinner } from '@/components/ui';
import { CARD, FIELD, BTN } from './shared';

const FIELDS = [
  ['name', 'Business / shop name', { required: true, minLength: 3, maxLength: 100 }],
  ['contactPerson', 'Contact person', { required: true, minLength: 2, maxLength: 80 }],
  ['address', 'Business address', { required: true, minLength: 10, maxLength: 300 }],
  ['email', 'Email (optional)', { type: 'email', maxLength: 120 }],
  ['gstin', 'GSTIN (optional)', { minLength: 15, maxLength: 15 }],
];

export function Register() {
  const { user, refreshVendor } = useApp();
  const [form, setForm] = useState({ name: '', contactPerson: user?.name || '', address: '', email: user?.email || '', gstin: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await post('/me/vendor-register', form);
      toast.success('Vendor account ready');
      await refreshVendor();
    } catch (er) {
      toast.error(er.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${CARD} mx-auto max-w-lg space-y-3 sm:!p-6`}>
      <div className="text-center">
        <Store className="mx-auto h-10 w-10 text-green-700" />
        <h1 className="mt-2 text-xl font-extrabold text-stone-900">Vendor registration</h1>
        <p className="text-sm text-stone-500">Buy in bulk at vendor rates. Your account starts as soon as you register.</p>
      </div>
      {FIELDS.map(([key, label, props]) => (
        <label key={key} className="block text-sm font-bold text-stone-700">
          {label}
          <input {...props} className={`${FIELD} mt-1 font-normal`} value={form[key]} onChange={(e) => setForm({ ...form, [key]: key === 'gstin' ? e.target.value.toUpperCase() : e.target.value })} />
        </label>
      ))}
      <p className="text-xs text-stone-500">Mobile: +91 {user?.mobile}. This number will order only from the vendor portal.</p>
      <button className={BTN} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Create vendor account</button>
    </form>
  );
}

export function Blocked() {
  return (
    <div className="mx-auto max-w-md rounded-3xl border border-red-100 bg-red-50 p-8 text-center">
      <Ban className="mx-auto h-12 w-12 text-red-600" />
      <h1 className="mt-3 text-xl font-extrabold text-stone-900">Account blocked</h1>
      <p className="mt-2 text-sm text-stone-600">You cannot order right now. Please contact our team.</p>
      <Link href="/vendor/support" className={`${BTN} mt-5`}>Contact support</Link>
    </div>
  );
}
