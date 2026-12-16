import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Phone, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { errMsg } from '../api/client.js';
import { Spinner } from '../components/ui.jsx';
import Logo from '../components/Logo.jsx';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e?.preventDefault();
    if (!/^[6-9]\d{9}$/.test(mobile)) return toast.error('Enter valid 10-digit mobile');
    if (!password) return toast.error('Enter password');
    setBusy(true);
    try { await login(mobile, password); nav('/', { replace: true }); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-800 lg:block">
        <div className="absolute -left-20 -top-20 h-96 w-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-apple/30 blur-3xl" />
        <div className="relative flex h-full flex-col justify-end p-14 text-white">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-brand-200">Eat Fresh · Stay Healthy</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight">Manage your orchard<br />from one place.</h1>
          <p className="mt-4 max-w-md text-brand-100">Onboarding screens, Google Maps keys and customer location access — all in the Shimla Orchards admin.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Logo />
          <form onSubmit={submit} className="mt-10">
            <h2 className="text-2xl font-bold">Admin Login</h2>
            <p className="mt-1 text-sm text-stone-500">Sign in with your staff mobile number and password.</p>
            <label className="label mt-8">Mobile number</label>
            <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
              <Phone className="h-4 w-4 text-stone-400" /><span className="text-sm font-medium text-stone-500">+91</span>
              <input autoFocus inputMode="numeric" maxLength={10} className="w-full bg-transparent py-3 text-sm outline-none" placeholder="98765 43210" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} />
            </div>
            <label className="label mt-5">Password</label>
            <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
              <Lock className="h-4 w-4 text-stone-400" />
              <input type={show ? 'text' : 'password'} autoComplete="current-password" className="w-full bg-transparent py-3 text-sm outline-none" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShow(!show)} className="text-stone-400 hover:text-stone-700">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </div>
            <button className="btn-primary mt-6 w-full py-3" disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <>Login <ArrowRight className="h-4 w-4" /></>}</button>
          </form>
        </div>
      </div>
    </div>
  );
}
