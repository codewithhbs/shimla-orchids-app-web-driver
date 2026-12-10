import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, Smartphone, Truck, Wrench } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { put, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, PageLoader, Field, Toggle, Spinner, Confirm } from '../components/ui.jsx';

// datetime-local needs "YYYY-MM-DDTHH:mm" in local time
const toLocal = (v) => (v ? new Date(new Date(v).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

function AppCard({ icon: Icon, name, value, onChange, disabled }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <div className={`card space-y-4 p-6 ${value.enabled ? 'ring-2 ring-amber-400' : ''}`}>
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 place-items-center rounded-xl ${value.enabled ? 'bg-amber-100 text-amber-700' : 'bg-brand-50 text-brand-700'}`}><Icon className="h-5 w-5" /></span>
        <div className="flex-1"><p className="font-semibold">{name}</p><p className="text-xs text-stone-500">{value.enabled ? 'Under maintenance: app is locked' : 'Live'}</p></div>
      </div>
      <Toggle checked={value.enabled} onChange={(v) => !disabled && set('enabled', v)} label="Maintenance mode" hint="Blocks every screen and API for this app. Payment webhooks keep working." />
      <Field label="Title"><input className="input" maxLength={80} disabled={disabled} value={value.title} onChange={(e) => set('title', e.target.value)} /></Field>
      <Field label="Message"><textarea rows={3} className="input" maxLength={300} disabled={disabled} value={value.message} onChange={(e) => set('message', e.target.value)} /></Field>
      <Field label="Expected back at (optional)" hint="Only shown to users. Switch maintenance off manually.">
        <input type="datetime-local" className="input" disabled={disabled} value={toLocal(value.until)} onChange={(e) => set('until', e.target.value ? new Date(e.target.value).toISOString() : null)} />
      </Field>
    </div>
  );
}

export default function Maintenance() {
  const { can } = useAuth();
  const canWrite = can('settings.write');
  const { data, loading } = useFetch('/maintenance');
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { if (data) setF(data); }, [data]);
  if (loading || !f) return <PageLoader />;

  // Turning maintenance ON is disruptive, so it needs a confirm
  const turningOn = (data && ['customer', 'driver'].some((a) => f[a].enabled && !data[a].enabled));
  const save = async () => {
    setBusy(true);
    try { const r = await put('/maintenance', f); setF(r); toast.success('Saved. Open apps update instantly'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); setConfirm(false); }
  };

  return (
    <>
      <PageHeader title="Maintenance Mode" subtitle="Lock the customer or driver app while you work on the system."
        actions={canWrite && <button className="btn-primary" disabled={busy} onClick={() => (turningOn ? setConfirm(true) : save())}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />}Save</button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <AppCard icon={Smartphone} name="Customer app" value={f.customer} disabled={!canWrite} onChange={(v) => setF({ ...f, customer: v })} />
        <AppCard icon={Truck} name="Driver app" value={f.driver} disabled={!canWrite} onChange={(v) => setF({ ...f, driver: v })} />
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-stone-500"><Wrench className="h-4 w-4" />Website is not affected. Riders mid-delivery will be blocked too, so prefer quiet hours.</p>
      <Confirm open={confirm} onClose={() => setConfirm(false)} onConfirm={save} confirmText="Lock app" title="Turn on maintenance?" text="Users will not be able to use the app until you turn it off." />
    </>
  );
}
