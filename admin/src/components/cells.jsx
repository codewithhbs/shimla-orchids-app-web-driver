import { CheckCircle2, XCircle } from 'lucide-react';
import { imgSrc, rupees, dateTime } from '../lib/format.js';

const TONES = {
  green: 'bg-brand-100 text-brand-800', amber: 'bg-amber-100 text-amber-800', red: 'bg-red-100 text-red-700',
  sky: 'bg-sky-100 text-sky-800', stone: 'bg-stone-100 text-stone-600', violet: 'bg-violet-100 text-violet-800',
};
const STATUS_TONE = {
  placed: 'amber', accepted: 'sky', processing: 'violet', ready: 'violet', out_for_delivery: 'sky', delivered: 'green', completed: 'green',
  cancelled: 'red', payment_failed: 'red', pending_payment: 'stone',
  pending: 'amber', paid: 'green', failed: 'red', refund_initiated: 'violet', refunded: 'stone', partially_refunded: 'violet', created: 'stone',
  requested: 'amber', approved: 'sky', rejected: 'red', initiated: 'violet',
  draft: 'stone', ordered: 'sky', partial: 'amber', received: 'green',
  open: 'amber', in_progress: 'sky', closed: 'stone', published: 'green', archived: 'stone',
  assigned: 'amber', picked_up: 'sky', arrived: 'violet',
};
export const Badge = ({ children, tone = 'stone' }) => <span className={`badge ${TONES[tone]}`}>{children}</span>;
export const StatusPill = ({ s }) => <Badge tone={STATUS_TONE[s] || 'stone'}>{String(s || '—').replace(/_/g, ' ')}</Badge>;
export const Active = ({ v }) => (v ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700"><CheckCircle2 className="h-4 w-4" />Active</span> : <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-400"><XCircle className="h-4 w-4" />Inactive</span>);
export const Thumb = ({ src, className = 'h-10 w-10' }) => <div className={`${className} shrink-0 overflow-hidden rounded-lg bg-stone-100`}>{imgSrc(src) && <img src={imgSrc(src)} alt="" className="h-full w-full object-cover" />}</div>;
export const Money = ({ v }) => <span className="font-medium tabular-nums">{rupees(v)}</span>;
export const When = ({ v }) => <span className="whitespace-nowrap text-stone-500">{dateTime(v)}</span>;
export const Person = ({ u }) => (u ? <div><p className="font-medium">{u.name || 'Unnamed'}</p><p className="text-xs text-stone-500">{u.mobile}</p></div> : '—');
