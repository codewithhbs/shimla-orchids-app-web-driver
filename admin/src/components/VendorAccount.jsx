import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Drawer, PageLoader, Empty, Spinner } from './ui.jsx';
import { FormFields } from './form.jsx';
import { useFetch } from '../lib/hooks.js';
import { post, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { rupees, dateTime } from '../lib/format.js';

const fields = [
  { name: 'amount', label: 'Amount', type: 'money', required: true },
  { name: 'mode', label: 'Mode', type: 'select', options: ['cash', 'upi', 'bank', 'cheque', 'credit_note'], required: true },
  { name: 'reference', label: 'Reference / UTR', full: true },
  { name: 'note', label: 'Note (credit note: which return)', full: true },
];
const blank = { amount: 0, mode: 'upi', reference: '', note: '' };

export default function VendorAccount({ vendor, onClose }) {
  const { can } = useAuth();
  const { data, reload } = useFetch(vendor ? `/vendors/${vendor._id}/account` : null);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setForm(blank); }, [vendor?._id]);

  const save = async () => {
    if (!form.amount) return toast.error('Enter an amount');
    setBusy(true);
    try {
      await post(`/vendors/${vendor._id}/payments`, { amount: form.amount, mode: form.mode, reference: form.reference || undefined, note: form.note || undefined });
      toast.success('Saved');
      setForm(blank);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open={Boolean(vendor)} onClose={onClose} title={`Credit account · ${vendor?.name || ''}`}>
      {!data || data.name !== vendor?.name ? <PageLoader /> : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            {[['Credit limit', data.creditLimit], ['Available', data.available], ['Outstanding', data.outstanding], ['Overdue', data.overdue]].map(([k, v]) => (
              <div key={k} className={`rounded-xl p-3 ${k === 'Overdue' && v ? 'bg-red-50 text-red-700' : 'bg-stone-50'}`}>
                <p className="text-xs font-semibold uppercase opacity-70">{k}</p><p className="text-lg font-bold">{rupees(v)}</p>
              </div>
            ))}
          </div>
          {can('payments.write') && (
            <div className="space-y-3 rounded-xl border border-stone-200 p-3">
              <p className="text-sm font-semibold">Record payment / credit note</p>
              <FormFields fields={fields} form={form} setForm={setForm} />
              <button className="btn-primary" disabled={busy} onClick={save}>{busy && <Spinner className="h-4 w-4 text-white" />}Save</button>
            </div>
          )}
          {!data.entries.length ? <Empty text="No entries" /> : (
            <table className="w-full text-sm"><thead><tr><th className="th px-0">Date</th><th className="th">Ref</th><th className="th text-right">Amount</th><th className="th px-0 text-right">Balance</th></tr></thead>
              <tbody className="divide-y divide-stone-100">{data.entries.map((e, i) => (
                <tr key={i}><td className="py-2 text-xs text-stone-500">{dateTime(e.date)}</td><td className="td"><p className="capitalize">{e.type}</p><p className="text-xs text-stone-400">{e.ref}</p></td>
                  <td className={`td text-right font-medium ${e.amount < 0 ? 'text-brand-700' : ''}`}>{rupees(e.amount)}</td><td className="py-2 text-right">{rupees(e.balance)}</td></tr>))}</tbody></table>
          )}
        </div>
      )}
    </Drawer>
  );
}
