import { STATUS_LABEL } from '@/lib/format';
const TONE = { delivered: 'bg-brand-50 text-brand-800', completed: 'bg-brand-50 text-brand-800', cancelled: 'bg-red-50 text-red-700', payment_failed: 'bg-red-50 text-red-700', pending_payment: 'bg-amber-50 text-amber-800', out_for_delivery: 'bg-sky-50 text-sky-800' };
export default function StatusBadge({ status }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[status] || 'bg-stone-100 text-stone-700'}`}>{STATUS_LABEL[status] || status}</span>;
}
