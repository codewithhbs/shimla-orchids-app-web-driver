import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, ShoppingCart, Send, BellRing, TrendingUp, Moon } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { put, post, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, PageLoader, Field, Toggle, Spinner, StatCard } from '../components/ui.jsx';

const SAMPLE = { items: 'Apple, Banana and 2 more', count: '4', amount: '₹540', is_are: 'are' };
const preview = (t = '') => t.replace(/\{(items|count|amount|is_are)\}/g, (_, k) => SAMPLE[k]);
const hours = Array.from({ length: 24 }, (_, h) => h);
const hh = (h) => `${String(h).padStart(2, '0')}:00`;

function MessageCard({ title, when, value, onChange, disabled }) {
  return (
    <div className="card space-y-4 p-6">
      <div><p className="font-semibold">{title}</p><p className="text-xs text-stone-500">{when}</p></div>
      <Field label="Title"><input className="input" maxLength={80} disabled={disabled} value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} /></Field>
      <Field label="Message" hint="Use {items}, {count}, {amount}, {is_are}">
        <textarea rows={3} className="input" maxLength={200} disabled={disabled} value={value.body} onChange={(e) => onChange({ ...value, body: e.target.value })} />
      </Field>
      <div className="rounded-2xl bg-stone-100 p-3">
        <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-stone-400">Preview</p>
        <div className="flex gap-3 rounded-xl bg-white p-3 shadow-sm">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><ShoppingCart className="h-4 w-4" /></span>
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{preview(value.title)}</p><p className="text-xs text-stone-600">{preview(value.body)}</p></div>
        </div>
      </div>
    </div>
  );
}

export default function CartReminders() {
  const { can } = useAuth();
  const canWrite = can('marketing.write');
  const { data, loading, reload } = useFetch('/cart-reminder');
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState('');
  useEffect(() => { if (data) setF(data.config); }, [data]);
  if (loading || !f) return <PageLoader />;
  const set = (k, v) => setF({ ...f, [k]: v });
  const num = (k) => (e) => set(k, Number(e.target.value));

  const save = async () => {
    setBusy('save');
    try { setF(await put('/cart-reminder', f)); toast.success('Saved'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const run = async () => {
    setBusy('run');
    try {
      const r = await post('/cart-reminder/run');
      if (r.skipped === 'quiet-hours') toast('Quiet hours right now, nothing sent');
      else if (r.skipped === 'disabled') toast('Reminders are switched off');
      else toast.success(`${r.sent} reminder${r.sent === 1 ? '' : 's'} sent`);
      reload?.();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const s = data.stats || {};

  return (
    <>
      <PageHeader title="Cart Reminders" subtitle="Automatic push to customers who added items but did not check out."
        actions={canWrite && (
          <div className="flex gap-2">
            <button className="btn-ghost" disabled={!!busy} onClick={run}>{busy === 'run' ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}Run now</button>
            <button className="btn-primary" disabled={!!busy} onClick={save}>{busy === 'save' ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />}Save</button>
          </div>
        )} />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Reminders sent (7 days)" value={s.sent7d ?? 0} icon={BellRing} />
        <StatCard label="Orders after a reminder (7 days)" value={s.recovered7d ?? 0} icon={TrendingUp} sub="Ordered within 48 h of the push" />
        <StatCard label="Active carts (7 days)" value={s.activeCarts7d ?? 0} icon={ShoppingCart} />
      </div>

      <div className="card mb-6 grid gap-5 p-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Toggle checked={f.enabled} onChange={(v) => canWrite && set('enabled', v)} label="Send cart reminders" hint="Checked every 15 minutes. Max 2 reminders per cart; any cart change starts over." />
          <Field label="First reminder after (minutes)">
            <input type="number" min={15} max={1440} className="input" disabled={!canWrite} value={f.firstAfterMinutes} onChange={num('firstAfterMinutes')} />
          </Field>
          <Toggle checked={f.secondEnabled} onChange={(v) => canWrite && set('secondEnabled', v)} label="Send a second reminder" />
          {f.secondEnabled && (
            <Field label="Second reminder after (hours)">
              <input type="number" min={2} max={168} className="input" disabled={!canWrite} value={f.secondAfterHours} onChange={num('secondAfterHours')} />
            </Field>
          )}
        </div>
        <div className="space-y-4">
          <p className="flex items-center gap-2 font-medium"><Moon className="h-4 w-4 text-stone-500" />Quiet hours (IST)</p>
          <p className="text-xs text-stone-500">No reminders between these hours. Pending ones go out after quiet hours end.</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="From"><select className="input" disabled={!canWrite} value={f.quietStart} onChange={num('quietStart')}>{hours.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select></Field>
            <Field label="To"><select className="input" disabled={!canWrite} value={f.quietEnd} onChange={num('quietEnd')}>{hours.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select></Field>
          </div>
          <p className="text-xs text-stone-500">Skipped automatically: customers who already ordered, blocked accounts, carts older than 7 days and items now out of stock.</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <MessageCard title="First reminder" when={`${f.firstAfterMinutes} min after the last cart change`} value={f.first} disabled={!canWrite} onChange={(v) => set('first', v)} />
        {f.secondEnabled && <MessageCard title="Second reminder" when={`${f.secondAfterHours} h after the last cart change`} value={f.second} disabled={!canWrite} onChange={(v) => set('second', v)} />}
      </div>
    </>
  );
}
