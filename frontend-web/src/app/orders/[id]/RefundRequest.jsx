'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { get, post } from '@/lib/api';
import { rupees, img, dateTime } from '@/lib/format';
import { Modal, Spinner } from '@/components/ui';

export const DESTINATIONS = {
  wallet: ['Shimla Wallet', 'Instant once approved'],
  original: ['Razorpay (original payment)', '5–7 working days'],
};

export function DestinationPicker({ options, value, onChange }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-stone-900">Where should we send the money?</p>
      {options.map((key) => (
        <label key={key} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${value === key ? 'border-green-600 bg-green-50' : 'border-stone-200'}`}>
          <input type="radio" name="refundTo" checked={value === key} onChange={() => onChange(key)} className="accent-green-600" />
          <span>
            <span className="block font-bold text-stone-800">{DESTINATIONS[key][0]}</span>
            <span className="block text-xs text-stone-500">{DESTINATIONS[key][1]}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

// Refund for selected items only
export default function RefundRequest({ orderId, version, onDone }) {
  const router = useRouter();
  const { supportPath } = useApp();
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState({});
  const [reason, setReason] = useState('');
  const [refundTo, setRefundTo] = useState('wallet');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    get(`/orders/${orderId}/refund-options`).then(setInfo).catch(() => setInfo(null));
  }, [orderId, version]);

  if (!info?.eligible) return null;

  const picked = info.items.filter((i) => qty[i.variant] > 0);
  const total = Math.min(picked.reduce((s, i) => s + i.amounts[qty[i.variant] - 1], 0), info.maxAmount);
  const change = (i, n) => setQty({ ...qty, [i.variant]: Math.min(Math.max(n, 0), i.remaining) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await post(`/orders/${orderId}/refunds`, {
        items: picked.map((i) => ({ variant: i.variant, quantity: qty[i.variant] })),
        reason, refundTo: info.destinations.includes(refundTo) ? refundTo : 'wallet',
      });
      toast.success('Refund request sent');
      setOpen(false);
      setQty({});
      setReason('');
      onDone();
      if (res?.ticket) router.push(`${supportPath}?ticket=${res.ticket}`); // chat with us about this refund
    } catch (er) { toast.error(er.message); } finally { setBusy(false); }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white text-sm font-bold text-stone-700 hover:bg-stone-50">
        <RotateCcw className="h-4 w-4" /> Request refund
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Which items had a problem?">
        <form onSubmit={submit} className="space-y-4">
          <p className="text-xs text-stone-500">Only the items you pick are refunded. Delivery fee is not included. Available till {dateTime(info.until)}.</p>
          <div className="max-h-64 divide-y divide-stone-100 overflow-y-auto">
            {info.items.map((i) => (
              <div key={i.variant} className="flex items-center gap-3 py-2.5">
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-stone-50">{img(i.image) && <img src={img(i.image)} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-semibold">{i.name}</span>
                  <span className="block text-xs text-stone-500">{i.label} × {i.quantity}{i.remaining < i.quantity ? ` · ${i.quantity - i.remaining} already requested` : ''}</span>
                </span>
                {i.remaining > 0 && (
                  <span className="flex items-center gap-2">
                    <button type="button" aria-label={`Less ${i.name}`} onClick={() => change(i, (qty[i.variant] || 0) - 1)} className="grid h-8 w-8 place-items-center rounded-lg border border-stone-200"><Minus className="h-3.5 w-3.5" /></button>
                    <b className="w-5 text-center text-sm">{qty[i.variant] || 0}</b>
                    <button type="button" aria-label={`More ${i.name}`} onClick={() => change(i, (qty[i.variant] || 0) + 1)} className="grid h-8 w-8 place-items-center rounded-lg border border-stone-200"><Plus className="h-3.5 w-3.5" /></button>
                  </span>
                )}
              </div>
            ))}
          </div>
          <textarea required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What was wrong?" className="min-h-20 w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm outline-none focus:border-stone-400" />
          <DestinationPicker options={info.destinations} value={info.destinations.includes(refundTo) ? refundTo : 'wallet'} onChange={setRefundTo} />
          <button disabled={busy || !picked.length} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-600 text-sm font-bold text-white disabled:bg-stone-200 disabled:text-stone-400">
            {busy && <Spinner className="h-4 w-4" />} Request refund {picked.length ? rupees(total) : ''}
          </button>
        </form>
      </Modal>
    </>
  );
}
