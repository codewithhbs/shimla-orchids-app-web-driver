import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CreditCard, Cloud, Mail, MessageCircle, Smartphone, Save, FlaskConical, Eye, EyeOff, CheckCircle2, XCircle, ExternalLink, ShieldCheck } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { put, post, errMsg } from '../api/client.js';
import { PageHeader, PageLoader, Field, Toggle, Spinner } from '../components/ui.jsx';

/* field: [name, label, type, hint, extra] types: text | secret | number | switch | select | color */
const TABS = [
  {
    id: 'razorpay', label: 'Razorpay', icon: CreditCard, desc: 'Online payments (UPI, cards, netbanking) for app + website.',
    doc: 'https://dashboard.razorpay.com/app/website-app-settings/api-keys',
    fields: [
      ['mode', 'Mode', 'select', 'Use test keys till launch', ['test', 'live']],
      ['keyId', 'Key ID', 'text', 'rzp_test_… / rzp_live_… (public, sent to checkout)'],
      ['keySecret', 'Key Secret', 'secret', 'Never shared with apps'],
      ['webhookSecret', 'Webhook Secret', 'secret', 'Webhook URL: https://api.yourdomain.com/api/v1/customer/payments/webhook — events: payment.captured, refund.processed'],
      ['businessName', 'Name on checkout', 'text'],
      ['themeColor', 'Checkout colour', 'color'],
    ],
    testHint: 'Calls Razorpay Orders API with these keys.',
  },
  {
    id: 'r2', label: 'Cloudflare R2', icon: Cloud, desc: 'Image uploads (public bucket) and invoices / delivery proof (private bucket).',
    doc: 'https://dash.cloudflare.com/?to=/:account/r2/api-tokens',
    fields: [
      ['accountId', 'Account ID', 'text', 'Endpoint auto = https://<account>.r2.cloudflarestorage.com'],
      ['endpoint', 'Custom endpoint (optional)', 'text', 'Leave blank to use account ID'],
      ['accessKeyId', 'Access Key ID', 'text'],
      ['secretAccessKey', 'Secret Access Key', 'secret'],
      ['publicBucket', 'Public bucket', 'text', 'Product / banner images'],
      ['publicUrl', 'Public URL', 'text', 'https://cdn.yourdomain.com or https://pub-xxxx.r2.dev'],
      ['privateBucket', 'Private bucket', 'text', 'Invoices, delivery proof (signed URLs)'],
      ['signedUrlExpires', 'Signed URL expiry (sec)', 'number'],
    ],
    testHint: 'Uploads & deletes a tiny file in the public bucket, checks private bucket.',
  },
  {
    id: 'smtp', label: 'SMTP Email', icon: Mail, desc: 'Emails: contact / partner form alerts to team, auto-replies to customers.',
    fields: [
      ['enabled', 'Enable email', 'switch'],
      ['host', 'SMTP host', 'text', 'smtp.gmail.com / smtp.hostinger.com / email-smtp.ap-south-1.amazonaws.com'],
      ['port', 'Port', 'number', '587 (TLS) or 465 (SSL)'],
      ['secure', 'SSL (port 465)', 'switch'],
      ['user', 'Username', 'text'],
      ['pass', 'Password / App password', 'secret'],
      ['fromName', 'From name', 'text'],
      ['fromEmail', 'From email', 'text'],
      ['notifyEmail', 'Team alert email', 'text', 'Where new enquiries go. Blank = website support email. Comma separate for many.'],
    ],
    testHint: 'Logs in to SMTP. Enter an email to also receive a test mail.', testTo: 'you@example.com',
  },
  {
    id: 'whatsapp', label: 'WhatsApp API', icon: MessageCircle, desc: 'Meta WhatsApp Cloud API — OTP on WhatsApp.',
    doc: 'https://developers.facebook.com/apps',
    fields: [
      ['enabled', 'Enable WhatsApp', 'switch'],
      ['phoneNumberId', 'Phone number ID', 'text'],
      ['businessAccountId', 'WhatsApp Business Account ID', 'text'],
      ['accessToken', 'Permanent access token', 'secret', 'System user token with whatsapp_business_messaging'],
      ['apiVersion', 'Graph API version', 'text'],
      ['otpTemplate', 'OTP template name', 'text', 'Approved "Authentication" template, e.g. login_otp'],
      ['otpLanguage', 'OTP template language', 'text', 'en / en_US / hi'],
      ['otpCopyButton', 'Template has copy-code button', 'switch'],
    ],
    testHint: 'Checks the number. Enter a mobile to also send Meta’s hello_world template.', testTo: '9876543210',
  },
  {
    id: 'hoverchat', label: 'HoverChat (WhatsApp OTP)', icon: MessageCircle, desc: 'OTP on WhatsApp via HoverChat using approved template.',
    doc: 'https://hoverchat.hovermessage.com',
    fields: [
      ['enabled', 'Enable HoverChat', 'switch'],
      ['baseUrl', 'API base URL', 'text'],
      ['apiKey', 'API key', 'secret'],
      ['apiSecret', 'API secret', 'secret'],
      ['channelId', 'Channel ID', 'text'],
      ['otpTemplate', 'OTP template name', 'text', 'Must be APPROVED, e.g. otp_verify'],
      ['otpLanguage', 'OTP template language', 'text', 'en_US / en / hi'],
      ['otpCopyButton', 'Template has copy-code button', 'switch'],
      ['sendPath', 'Send message path', 'text', 'HoverChat send-message endpoint'],
    ],
    testHint: 'Lists APPROVED templates and checks your OTP template. Enter a mobile to also send a test OTP 123456.', testTo: '9876543210',
  },
  {
    id: 'sms', label: 'SMS / OTP', icon: Smartphone, desc: 'Login OTP delivery for customer app, website, driver app and admin.',
    doc: 'https://control.msg91.com/app/',
    fields: [
      ['otpChannel', 'Send OTP via', 'select', 'WhatsApp needs WhatsApp API configured', [{ value: 'hoverchat', label: 'WhatsApp (HoverChat)' }, { value: 'sms', label: 'SMS (MSG91)' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'both', label: 'SMS + WhatsApp' }]],
      ['authKey', 'MSG91 Auth key', 'secret'],
      ['templateId', 'MSG91 OTP template ID', 'text', 'DLT approved template with ##OTP##'],
    ],
    testHint: 'Sends OTP 123456 to the number via selected channel.', testTo: '9876543210', testRequired: true,
  },
];

function Secret({ value, onChange, has, onClear }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="relative">
        <input type={show ? 'text' : 'password'} autoComplete="new-password" spellCheck={false} className="input pr-10 font-mono text-xs" placeholder={has ? 'Saved — leave blank to keep' : 'Not set'} value={value} onChange={(e) => onChange(e.target.value.trim())} />
        <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
      </div>
      {has && <button type="button" onClick={onClear} className="mt-1 text-xs font-medium text-red-600 hover:underline">Remove saved value</button>}
    </div>
  );
}

function Panel({ tab, initial, onSaved }) {
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [to, setTo] = useState('');
  const [result, setResult] = useState(null);
  useEffect(() => {
    const v = { ...initial };
    tab.fields.filter((x) => x[2] === 'secret').forEach(([n]) => { v[n] = ''; });
    setF(v); setResult(null);
  }, [initial, tab]);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  const save = async () => {
    setBusy(true);
    try {
      const body = {};
      for (const [n, , type] of tab.fields) {
        if (type === 'secret') { if (f[`clear_${n}`]) body[`clear_${n}`] = true; else if (f[n]) body[n] = f[n]; } else if (f[n] !== undefined) body[n] = type === 'number' ? Number(f[n]) : f[n];
      }
      const data = await put(`/integrations/${tab.id}`, body);
      toast.success(`${tab.label} saved`); onSaved(tab.id, data);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const test = async () => {
    setTesting(true); setResult(null);
    try { setResult(await post(`/integrations/${tab.id}/test`, to ? { to } : {})); } catch (e) { setResult({ ok: false, message: errMsg(e) }); } finally { setTesting(false); }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <div className="card p-6 xl:col-span-2">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div><h2 className="flex items-center gap-2 text-lg font-semibold"><tab.icon className="h-5 w-5 text-brand-700" />{tab.label}</h2><p className="text-sm text-stone-500">{tab.desc}</p></div>
          {tab.doc && <a href={tab.doc} target="_blank" rel="noreferrer" className="btn-ghost shrink-0 py-1.5 text-xs">Get keys <ExternalLink className="h-3.5 w-3.5" /></a>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {tab.fields.map(([n, label, type, hint, opts]) => (
            <Field key={n} label={type === 'switch' ? '' : label} hint={hint} className={['secret', 'switch'].includes(type) || (hint && hint.length > 60) ? 'sm:col-span-2' : ''}>
              {type === 'switch' ? <Toggle label={label} checked={Boolean(f[n])} onChange={(v) => set(n, v)} />
                : type === 'secret' ? (f[`clear_${n}`] ? <div className="flex items-center justify-between rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">Will be removed on save<button className="font-semibold underline" onClick={() => set(`clear_${n}`, false)}>Undo</button></div>
                  : <Secret value={f[n] || ''} has={initial?.[`has_${n}`]} onChange={(v) => set(n, v)} onClear={() => set(`clear_${n}`, true)} />)
                  : type === 'select' ? <select className="input" value={f[n] ?? ''} onChange={(e) => set(n, e.target.value)}>{opts.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}</select>
                    : type === 'color' ? <div className="flex gap-2"><input type="color" className="h-10 w-14 cursor-pointer rounded-lg border border-stone-200" value={f[n] || '#1f5a2e'} onChange={(e) => set(n, e.target.value)} /><input className="input font-mono" value={f[n] || ''} onChange={(e) => set(n, e.target.value)} /></div>
                      : <input type={type === 'number' ? 'number' : 'text'} className="input font-mono text-sm" value={f[n] ?? ''} onChange={(e) => set(n, e.target.value)} />}
            </Field>
          ))}
        </div>
        {tab.id === 'razorpay' && f.mode === 'live' && f.keyId && !String(f.keyId).startsWith('rzp_live') && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Mode is LIVE but Key ID is not a live key.</p>}
        <div className="mt-6 flex justify-end"><button className="btn-primary" disabled={busy} onClick={save}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />}Save {tab.label}</button></div>
      </div>
      <div className="space-y-6">
        <div className="card space-y-3 p-6">
          <h3 className="flex items-center gap-2 font-semibold"><FlaskConical className="h-5 w-5 text-brand-700" />Test connection</h3>
          <p className="text-xs text-stone-500">Save first. {tab.testHint}</p>
          {tab.testTo && <input className="input" placeholder={tab.testTo} value={to} onChange={(e) => setTo(e.target.value.trim())} />}
          <button className="btn-ghost w-full" disabled={testing || (tab.testRequired && !to)} onClick={test}>{testing && <Spinner className="h-4 w-4" />}Run test</button>
          {result && (
            <div className={`rounded-xl p-3 text-sm ${result.ok ? 'bg-brand-50 text-brand-900' : 'bg-red-50 text-red-800'}`}>
              <p className="flex items-center gap-2 font-semibold">{result.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}{result.ok ? 'Working' : 'Failed'}{result.ms != null && <span className="ml-auto text-xs font-normal opacity-70">{result.ms} ms</span>}</p>
              <p className="mt-1 break-words text-xs">{result.message}</p>
            </div>
          )}
        </div>
        <div className="card flex gap-3 p-5 text-xs text-stone-600"><ShieldCheck className="h-5 w-5 shrink-0 text-brand-700" /><p>Secrets are stored on the server and shown masked. They are never sent to the apps or website. Values in backend <code>.env</code> are used when a field here is empty.</p></div>
      </div>
    </div>
  );
}

export default function Integrations() {
  const { data, loading, setData } = useFetch('/integrations');
  const [tab, setTab] = useState('razorpay');
  const current = TABS.find((t) => t.id === tab);
  const status = (id) => {
    const v = data?.[id];
    if (!v) return false;
    return { razorpay: v.keyId && v.has_keySecret, r2: v.accessKeyId && v.has_secretAccessKey && v.publicBucket, smtp: v.enabled && v.host, whatsapp: v.enabled && v.phoneNumberId && v.has_accessToken, hoverchat: v.enabled && v.has_apiKey && v.has_apiSecret && v.channelId, sms: v.otpChannel === 'hoverchat' ? data.hoverchat?.enabled : v.otpChannel === 'whatsapp' ? data.whatsapp?.enabled : v.has_authKey && v.templateId }[id];
  };
  return (
    <>
      <PageHeader title="Integrations" subtitle="API keys for payments, storage, email, WhatsApp and OTP. Changes apply within 30 seconds — no restart needed." />
      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === id ? 'bg-brand-700 text-white' : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'}`}>
            <Icon className="h-4 w-4" />{label}<span className={`h-2 w-2 rounded-full ${status(id) ? 'bg-emerald-400' : 'bg-stone-300'}`} />
          </button>
        ))}
      </div>
      {loading && !data ? <PageLoader /> : <Panel tab={current} initial={data?.[tab]} onSaved={(id, v) => setData({ ...data, [id]: v })} />}
    </>
  );
}
