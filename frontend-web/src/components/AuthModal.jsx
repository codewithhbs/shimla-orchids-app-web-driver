'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, Bike, Leaf, ShieldCheck, Smartphone, KeyRound, UserRound } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { api, patch } from '@/lib/api';
import { Modal, Spinner } from './ui';

const BTN = 'mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-600 text-base font-bold text-white transition hover:bg-green-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 disabled:active:scale-100';
const FIELD = 'h-12 w-full rounded-xl border border-stone-200 bg-stone-50 px-4 text-base outline-none transition focus:border-stone-400 focus:bg-white';

const STEPS = {
  mobile: { icon: Smartphone, title: () => 'Login or Sign up' },
  otp: { icon: KeyRound, title: () => 'Verify OTP' },
  profile: { icon: UserRound, title: (brand) => `Welcome to ${brand}!` },
};

const motionOk = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function AuthModal() {
  const { authOpen, setAuthOpen, onLoggedIn, site, setUser } = useApp();
  const [step, setStep] = useState('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [profile, setProfile] = useState({ name: '', email: '' });
  const [role, setRole] = useState('customer');
  const router = useRouter();
  const portal = usePathname().startsWith('/vendor');
  const pending = useRef(null);
  const otpRef = useRef(null);
  const boxesRef = useRef(null);
  const bodyRef = useRef(null);
  const verifying = useRef(false);

  useEffect(() => { if (authOpen) { setStep('mobile'); setOtp(''); setRole(portal ? 'vendor' : 'customer'); } }, [authOpen]);
  useEffect(() => { if (wait <= 0) return undefined; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => {
    if (motionOk()) bodyRef.current?.animate?.([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'translateX(0)' }], { duration: 280, easing: 'ease-out' });
    if (step !== 'otp') return undefined;
    const t = setTimeout(() => otpRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [step]);

  const shake = () => {
    if (!motionOk()) return;
    boxesRef.current?.animate?.([0, -8, 8, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 350 });
  };

  const send = async (e) => {
    e?.preventDefault();
    if (busy) return;
    if (!/^[6-9]\d{9}$/.test(mobile)) return toast.error('Enter a valid 10 digit mobile number');
    setBusy(true);
    try {
      await api('/auth/send-otp', { method: 'POST', body: { mobile }, auth: false });
      setOtp('');
      setStep('otp');
      setWait(30);
      toast.success('OTP sent');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (code) => {
    if (code.length !== 6 || verifying.current) return;
    verifying.current = true;
    setBusy(true);
    try {
      const { data } = await api('/auth/verify-otp', { method: 'POST', body: { mobile, otp: code }, auth: false });
      if (data.isNew || !data.user.name) {
        pending.current = data;
        localStorage.setItem('so_web_auth', JSON.stringify({ accessToken: data.accessToken, refreshToken: data.refreshToken }));
        setStep('profile');
      } else {
        await onLoggedIn(data);
        toast.success(`Welcome back, ${data.user.name.split(' ')[0]}!`);
      }
    } catch (err) {
      toast.error(err.message);
      setOtp('');
      shake();
      otpRef.current?.focus();
    } finally {
      verifying.current = false;
      setBusy(false);
    }
  };

  const onOtp = (e) => {
    const code = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(code);
    if (code.length === 6) verify(code);
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (profile.name.trim().length < 2) return toast.error('Please enter your name');
    setBusy(true);
    try {
      const u = await patch('/me', { name: profile.name.trim(), ...(profile.email && { email: profile.email.trim() }) });
      await onLoggedIn({ ...pending.current, user: u });
      setUser(u);
      toast.success('Account created 🎉');
      if (role === 'vendor') router.push('/vendor');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const { icon: StepIcon, title } = STEPS[step];

  return (
    <Modal open={authOpen} onClose={() => step !== 'profile' && setAuthOpen(false)} hideClose={step === 'profile'}>
      <div className="overflow-hidden">
        {/* Header */}
        <div className="relative rounded-2xl bg-gradient-to-b from-green-100 to-green-50 px-4 py-5 text-center">
          {step === 'otp' && (
            <button type="button" aria-label="Back" onClick={() => setStep('mobile')} className="absolute left-2 top-2 grid h-11 w-11 place-items-center rounded-full text-stone-600 hover:bg-white">
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-green-600 shadow-sm">
            <StepIcon className="h-7 w-7" />
          </span>
          <h2 className="mt-3 text-xl font-extrabold text-stone-900 sm:text-2xl">{title(site?.brand?.name)}</h2>
          {step === 'mobile' && !portal && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[11px] font-bold text-stone-600">
              {[[Bike, '15 min delivery'], [Leaf, 'Farm fresh'], [ShieldCheck, 'Quality checked']].map(([I, t]) => (
                <span key={t} className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1">
                  <I className="h-3 w-3 text-green-600" /> {t}
                </span>
              ))}
            </div>
          )}
        </div>

        <div ref={bodyRef} className="px-1 pt-4">
          {step === 'mobile' && (
            <form onSubmit={send}>
              <p className="text-center text-sm text-stone-500">Enter your mobile number to get a one-time password</p>
              <div className="mt-4 flex h-12 items-center overflow-hidden rounded-xl border border-stone-200 bg-stone-50 transition focus-within:border-stone-400 focus-within:bg-white">
                <span className="border-r border-stone-200 px-4 text-base font-bold text-stone-700">+91</span>
                <input autoFocus type="tel" inputMode="numeric" autoComplete="tel-national" aria-label="Mobile number" maxLength={10} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} placeholder="Mobile number" className="h-full w-full min-w-0 bg-transparent px-4 text-base font-semibold tracking-wider outline-none placeholder:font-normal placeholder:tracking-normal" />
              </div>
              <button className={BTN} disabled={busy || mobile.length !== 10}>
                {busy && <Spinner className="h-4 w-4" />} Continue
              </button>
              <p className="mt-4 text-center text-xs text-stone-400">
                By continuing you agree to our <Link href="/p/terms-and-conditions" className="underline" onClick={() => setAuthOpen(false)}>Terms</Link> & <Link href="/p/privacy-policy" className="underline" onClick={() => setAuthOpen(false)}>Privacy Policy</Link>.
              </p>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={(e) => { e.preventDefault(); verify(otp); }}>
              <p className="text-center text-sm text-stone-500">
                Sent to <b className="text-stone-800">+91 {mobile}</b>{' '}
                <button type="button" className="font-bold text-green-600" onClick={() => setStep('mobile')}>Change</button>
              </p>
              <div ref={boxesRef} className="relative mt-4 grid grid-cols-6 gap-2">
                {Array.from({ length: 6 }, (_, i) => (
                  <span key={i} className={`grid h-12 place-items-center rounded-xl border text-xl font-extrabold transition ${otp[i] ? 'border-green-200 bg-green-50 text-stone-900' : i === otp.length ? 'animate-pulse border-stone-400 bg-white' : 'border-stone-200 bg-stone-50'}`}>
                    {otp[i] || ''}
                  </span>
                ))}
                <input ref={otpRef} type="tel" inputMode="numeric" autoComplete="one-time-code" aria-label="6 digit OTP" value={otp} onChange={onOtp} readOnly={busy} className="absolute inset-0 h-full w-full cursor-text text-base opacity-0" />
              </div>
              <button className={BTN} disabled={busy || otp.length !== 6}>
                {busy && <Spinner className="h-4 w-4" />} Verify & continue
              </button>
              <p className="mt-4 text-center text-sm text-stone-500">
                {wait > 0 ? `Resend OTP in ${wait}s` : <button type="button" onClick={send} disabled={busy} className="font-bold text-green-600 disabled:opacity-50">Resend OTP</button>}
              </p>
            </form>
          )}

          {step === 'profile' && (
            <form onSubmit={saveProfile}>
              <p className="text-center text-sm text-stone-500">Tell us your name to finish signing up</p>
              <p id="auth-role" className="mb-1 mt-4 text-sm font-bold text-stone-700">I am a</p>
              <div role="radiogroup" aria-labelledby="auth-role" className="grid grid-cols-2 gap-2">
                {[['customer', 'Customer', 'Shop for home'], ['vendor', 'Vendor', 'Buy in bulk']].map(([key, label, hint]) => (
                  <button key={key} type="button" role="radio" aria-checked={role === key} onClick={() => setRole(key)} className={`rounded-xl border p-3 text-left transition ${role === key ? 'border-green-600 bg-green-50' : 'border-stone-200'}`}>
                    <span className="block text-sm font-bold text-stone-900">{label}</span>
                    <span className="block text-xs text-stone-500">{hint}</span>
                  </button>
                ))}
              </div>
              <label htmlFor="auth-name" className="mb-1 mt-4 block text-sm font-bold text-stone-700">Full name</label>
              <input id="auth-name" autoFocus autoComplete="name" className={FIELD} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="Your name" />
              <label htmlFor="auth-email" className="mb-1 mt-3 block text-sm font-bold text-stone-700">Email (optional)</label>
              <input id="auth-email" type="email" autoComplete="email" className={FIELD} value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="you@example.com" />
              <button className={BTN} disabled={busy || profile.name.trim().length < 2}>
                {busy && <Spinner className="h-4 w-4" />} {role === 'vendor' ? 'Continue as vendor' : 'Create account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}