'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2 } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { api } from '@/lib/api';
import { Field, Spinner } from './ui';

export function useEnquiry(type) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState({});
  const submit = async (body) => {
    setBusy(true); setErrors({});
    try { await api('/enquiries', { method: 'POST', body: { type, ...body } }); setDone(true); }
    catch (e) { setErrors(e.details || {}); toast.error(e.message); } finally { setBusy(false); }
  };
  return { busy, done, setDone, errors, submit };
}

const Done = ({ title, text, onAgain }) => (
  <div className="flex flex-col items-center py-10 text-center"><CheckCircle2 className="mb-4 h-14 w-14 text-brand-600" /><p className="text-xl font-bold">{title}</p><p className="mt-2 max-w-sm text-sm text-stone-500">{text}</p>{onAgain && <button className="btn-outline mt-6" onClick={onAgain}>Send another</button>}</div>
);
const err = (e, k) => (Array.isArray(e[k]) ? e[k][0] : e[k]);
const digits = (n) => (e) => e.target.value.replace(/\D/g, '').slice(0, n);

export function ContactForm() {
  const { user } = useApp();
  const { busy, done, setDone, errors, submit } = useEnquiry('contact');
  const [f, setF] = useState({ name: user?.name || '', mobile: user?.mobile || '', email: user?.email || '', subject: '', message: '' });
  if (done) return <Done title="Message sent!" text="Thanks for reaching out. Our team will get back to you shortly." onAgain={() => { setDone(false); setF({ ...f, subject: '', message: '' }); }} />;
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(f); }} className="grid gap-4 sm:grid-cols-2">
      <Field label="Your name" error={err(errors, 'name')}><input className="input" required minLength={2} maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Mobile number" error={err(errors, 'mobile')}><input className="input" required inputMode="numeric" pattern="[6-9][0-9]{9}" value={f.mobile} onChange={(e) => setF({ ...f, mobile: digits(10)(e) })} /></Field>
      <Field label="Email (optional)" error={err(errors, 'email')}><input type="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label="Subject" error={err(errors, 'subject')}><input className="input" maxLength={120} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
      <Field label="Message" error={err(errors, 'message')} className="sm:col-span-2"><textarea className="input min-h-32" required minLength={5} maxLength={2000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
      <button className="btn-primary sm:col-span-2 sm:w-max" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}Send message</button>
    </form>
  );
}

export function PartnerForm({ cities = [], vehicleTypes = [] }) {
  const { busy, done, errors, submit } = useEnquiry('partner');
  const [f, setF] = useState({ name: '', mobile: '', email: '', city: cities[0] || '', pincode: '', vehicleType: vehicleTypes[0] || '', hasLicense: true, availability: 'Full time', experience: '', message: '' });
  if (done) return <Done title="Application received!" text="Our onboarding team will call you within 48 hours for verification." />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(f); }} className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" error={err(errors, 'name')}><input className="input" required minLength={2} maxLength={80} value={f.name} onChange={set('name')} /></Field>
      <Field label="Mobile number" error={err(errors, 'mobile')}><input className="input" required inputMode="numeric" pattern="[6-9][0-9]{9}" value={f.mobile} onChange={(e) => setF({ ...f, mobile: digits(10)(e) })} /></Field>
      <Field label="City" error={err(errors, 'city')}>{cities.length ? <select className="input" value={f.city} onChange={set('city')}>{cities.map((c) => <option key={c}>{c}</option>)}<option>Other</option></select> : <input className="input" required value={f.city} onChange={set('city')} />}</Field>
      <Field label="Area pincode" error={err(errors, 'pincode')}><input className="input" required inputMode="numeric" pattern="[0-9]{6}" value={f.pincode} onChange={(e) => setF({ ...f, pincode: digits(6)(e) })} /></Field>
      <Field label="Vehicle" error={err(errors, 'vehicleType')}>{vehicleTypes.length ? <select className="input" value={f.vehicleType} onChange={set('vehicleType')}>{vehicleTypes.map((c) => <option key={c}>{c}</option>)}</select> : <input className="input" required value={f.vehicleType} onChange={set('vehicleType')} />}</Field>
      <Field label="Availability"><select className="input" value={f.availability} onChange={set('availability')}>{['Full time', 'Part time', 'Weekends only'].map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Email (optional)" error={err(errors, 'email')}><input type="email" className="input" value={f.email} onChange={set('email')} /></Field>
      <Field label="Delivery experience (optional)"><input className="input" maxLength={200} placeholder="e.g. 1 year with Zomato" value={f.experience} onChange={set('experience')} /></Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="h-4 w-4 accent-brand-700" checked={f.hasLicense} onChange={(e) => setF({ ...f, hasLicense: e.target.checked })} />I have a valid driving licence</label>
      <button className="btn-primary py-3.5 text-base sm:col-span-2" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}Apply now</button>
      <p className="text-center text-xs text-stone-400 sm:col-span-2">By applying you agree to be contacted by our onboarding team on call / WhatsApp.</p>
    </form>
  );
}
