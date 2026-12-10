import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Phone, ShieldCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { errMsg } from '../api/client.js';
import { Spinner } from '../components/ui.jsx';
import Logo from '../components/Logo.jsx';

export default function Login() {
  const { sendOtp, verifyOtp } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [busy, setBusy] = useState(false);
  const [timer, setTimer] = useState(0);
  const boxes = useRef([]);

  useEffect(() => {
    if (!timer) return;
    const t = setTimeout(() => setTimer(timer - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  const send = async (e) => {
    e?.preventDefault();
    if (!/^[6-9]\d{9}$/.test(mobile)) return toast.error('Enter valid 10-digit mobile');
    setBusy(true);
    try {
      await sendOtp(mobile);
      setStep('otp'); setTimer(30); toast.success('OTP sent');
      setTimeout(() => boxes.current[0]?.focus(), 50);
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  const verify = async (e) => {
    e?.preventDefault();
    const code = otp.join('');
    if (code.length !== 6) return toast.error('Enter 6-digit OTP');
    setBusy(true);
    try { await verifyOtp(mobile, code); nav('/', { replace: true }); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  const setDigit = (i, v) => {
    const d = v.replace(/\D/g, '');
    if (d.length > 1) { // paste
      const arr = d.slice(0, 6).split('');
      setOtp([...arr, ...Array(6 - arr.length).fill('')]);
      boxes.current[Math.min(arr.length, 5)]?.focus();
      return;
    }
    const next = [...otp]; next[i] = d; setOtp(next);
    if (d && i < 5) boxes.current[i + 1]?.focus();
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
          {step === 'mobile' ? (
            <form onSubmit={send} className="mt-10">
              <h2 className="text-2xl font-bold">Admin Login</h2>
              <p className="mt-1 text-sm text-stone-500">We'll send an OTP to your registered staff number.</p>
              <label className="label mt-8">Mobile number</label>
              <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
                <Phone className="h-4 w-4 text-stone-400" /><span className="text-sm font-medium text-stone-500">+91</span>
                <input autoFocus inputMode="numeric" maxLength={10} className="w-full bg-transparent py-3 text-sm outline-none" placeholder="98765 43210" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} />
              </div>
              <button className="btn-primary mt-5 w-full py-3" disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <>Send OTP <ArrowRight className="h-4 w-4" /></>}</button>
            </form>
          ) : (
            <form onSubmit={verify} className="mt-10">
              <button type="button" onClick={() => setStep('mobile')} className="mb-4 flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"><ArrowLeft className="h-4 w-4" />Change number</button>
              <h2 className="text-2xl font-bold">Verify OTP</h2>
              <p className="mt-1 text-sm text-stone-500">Sent to +91 {mobile}</p>
              <div className="mt-8 flex justify-between gap-2">
                {otp.map((d, i) => (
                  <input key={i} ref={(el) => (boxes.current[i] = el)} inputMode="numeric" maxLength={6} value={d}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => e.key === 'Backspace' && !otp[i] && i > 0 && boxes.current[i - 1].focus()}
                    className="h-12 w-12 rounded-xl border border-stone-200 bg-white text-center text-lg font-bold outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
                ))}
              </div>
              <button className="btn-primary mt-6 w-full py-3" disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <><ShieldCheck className="h-4 w-4" />Verify & Login</>}</button>
              <p className="mt-4 text-center text-sm text-stone-500">
                {timer ? <>Resend OTP in 00:{String(timer).padStart(2, '0')}</> : <button type="button" onClick={send} className="font-semibold text-brand-700 hover:underline">Resend OTP</button>}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
