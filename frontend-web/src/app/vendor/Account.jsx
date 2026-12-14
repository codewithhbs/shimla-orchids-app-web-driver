'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Download, FileText, RotateCcw } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { api, get, post } from '@/lib/api';
import { rupees, date, STATUS_LABEL } from '@/lib/format';
import { PageSpinner, Spinner } from '@/components/ui';
import { CARD, FIELD, BTN, payWithRazorpay } from './shared';

const label = (s) => (typeof STATUS_LABEL[s] === 'string' ? STATUS_LABEL[s] : s.replaceAll('_', ' '));

function useAccount() {
  const [data, setData] = useState(null);
  const load = useCallback(() => get('/vendor/account').then(setData).catch((e) => toast.error(e.message)), []);
  useEffect(() => { load(); }, [load]);
  return [data, load];
}

function Stat({ title, value, tone = 'text-stone-900' }) {
  return (
    <div className={CARD}>
      <p className="text-xs font-bold uppercase text-stone-400">{title}</p>
      <p className={`mt-1 text-xl font-extrabold ${tone}`}>{value}</p>
    </div>
  );
}

export function Overview({ onPaid }) {
  const { user, site } = useApp();
  const [a, load] = useAccount();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  if (!a) return <PageSpinner />;

  const pay = async () => {
    const paise = Math.round(Number(amount || a.outstanding / 100) * 100);
    if (paise < 100 || paise > a.outstanding) return toast.error(`Enter between ₹1 and ${rupees(a.outstanding)}`);
    setBusy(true);
    try {
      const payment = await post('/vendor/pay', { amount: paise });
      const paid = await payWithRazorpay(payment, { user, site, description: 'Outstanding payment', verify: (r) => post('/vendor/pay/verify', r) });
      if (paid) { toast.success('Payment received'); setAmount(''); await load(); onPaid?.(); }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat title="Credit limit" value={rupees(a.creditLimit)} />
        <Stat title="Available" value={rupees(a.available)} tone="text-green-700" />
        <Stat title="Outstanding" value={rupees(a.outstanding)} />
        <Stat title="Overdue" value={rupees(a.overdue)} tone={a.overdue ? 'text-red-600' : 'text-stone-900'} />
      </div>
      {a.advance > 0 && <p className="text-sm text-green-700">Advance with us: {rupees(a.advance)}</p>}

      <div className={CARD}>
        <h2 className="mb-2 font-extrabold text-stone-900">Unpaid bills</h2>
        {!a.bills.length && <p className="text-sm text-stone-500">Nothing to pay.</p>}
        <div className="divide-y divide-stone-100">
          {a.bills.map((b) => (
            <Link key={b.order} href={`/vendor/orders/${b.order}`} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-semibold text-stone-800">{b.number}</span>
                <span className={`text-xs ${b.overdue ? 'font-bold text-red-600' : 'text-stone-500'}`}>
                  {b.dueDate ? `${b.overdue ? 'Overdue since' : 'Due'} ${date(b.dueDate)}` : `Due ${a.creditDays} days after delivery`}
                </span>
              </span>
              <b>{rupees(b.balance)}</b>
            </Link>
          ))}
        </div>
      </div>

      {a.outstanding > 0 && site?.razorpayEnabled !== false && (
        <div className={`${CARD} flex flex-col gap-2 sm:flex-row`}>
          <input type="number" min="1" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Amount in ₹ (full: ${a.outstanding / 100})`} aria-label="Amount to pay" className={FIELD} />
          <button onClick={pay} disabled={busy} className={`${BTN} sm:w-48`}>{busy && <Spinner className="h-4 w-4" />} Pay now</button>
        </div>
      )}
    </div>
  );
}

export function Orders({ onReorder }) {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setLoading(true);
    api('/vendor/orders', { params: { page, limit: 20 } })
      .then((r) => { if (live) { setRows((old) => (page === 1 ? r.data : [...old, ...r.data])); setTotal(r.meta?.total || 0); } })
      .catch((e) => toast.error(e.message))
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [page]);

  const invoice = async (id) => {
    try {
      const { url } = await get(`/orders/${id}/invoice`);
      window.location.assign(url);
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (loading && !rows.length) return <PageSpinner />;
  if (!rows.length) return <p className={`${CARD} text-sm text-stone-500`}>No bulk orders yet.</p>;

  return (
    <div className="space-y-3">
      {rows.map((o) => (
        <div key={o._id} className={`${CARD} text-sm`}>
          <div className="flex items-start justify-between gap-3">
            <Link href={`/vendor/orders/${o._id}`} className="min-w-0">
              <span className="block truncate font-bold text-stone-900">{o.number}</span>
              <span className="text-xs text-stone-500">{date(o.createdAt)}{o.poNumber && ` · PO ${o.poNumber}`} · <span className="capitalize">{label(o.status)}</span>{o.paymentMethod === 'credit' && ' · On credit'}</span>
            </Link>
            <b>{rupees(o.total)}</b>
          </div>
          <p className="mt-1 truncate text-xs text-stone-500">{o.items.map((i) => `${i.name} ${i.label} × ${i.quantity}`).join(', ')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => onReorder(o)} className="flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 font-bold text-green-700"><RotateCcw className="h-4 w-4" /> Order again</button>
            {o.hasInvoice
              ? <button onClick={() => invoice(o._id)} className="flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 font-bold text-stone-700"><FileText className="h-4 w-4" /> {o.invoiceNumber || 'Invoice'}</button>
              : o.status !== 'cancelled' && <span className="self-center text-xs text-stone-400">Invoice after delivery</span>}
            {['pending_payment', 'placed', 'accepted'].includes(o.status) && <Link href={`/vendor/orders/${o._id}?cancel=1`} className="rounded-lg px-3 py-2 font-bold text-red-600 hover:bg-red-50">Cancel order</Link>}
          </div>
        </div>
      ))}
      {page * 20 < total && <button onClick={() => setPage(page + 1)} disabled={loading} className="w-full rounded-xl border border-stone-200 py-3 text-sm font-bold text-stone-600">Load more</button>}
    </div>
  );
}

// Leading = + - @ would run as a formula in Excel
const cell = (v) => `"${String(v).replace(/^([=+\-@])(?![\d.]+$)/, "'$1").replaceAll('"', '""')}"`;

export function Statement() {
  const [a] = useAccount();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  if (!a) return <PageSpinner />;

  const day = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const rows = a.entries.filter((e) => (!from || day(e.date) >= from) && (!to || day(e.date) <= to));

  const download = () => {
    const csv = [['Date', 'Type', 'Reference', 'Amount', 'Balance'], ...rows.map((e) => [day(e.date), e.type, e.ref, e.amount / 100, e.balance / 100])]
      .map((r) => r.map(cell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'statement.csv' });
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className={`${CARD} flex flex-col gap-2 sm:flex-row sm:items-center`}>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" className={FIELD} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" className={FIELD} />
        <button onClick={download} disabled={!rows.length} className={`${BTN} sm:w-56`}><Download className="h-4 w-4" /> Download CSV</button>
      </div>
      <div className={`${CARD} overflow-x-auto`}>
        {!rows.length ? <p className="text-sm text-stone-500">No credit entries yet.</p> : (
          <table className="w-full min-w-[480px] text-sm">
            <thead><tr className="text-left text-xs uppercase text-stone-400"><th className="py-2">Date</th><th>Details</th><th className="text-right">Amount</th><th className="text-right">Balance</th></tr></thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((e, i) => (
                <tr key={i}>
                  <td className="py-2">{date(e.date)}</td>
                  <td><span className="block capitalize">{e.type}</span><span className="text-xs text-stone-400">{e.ref}</span></td>
                  <td className={`text-right font-semibold ${e.amount < 0 ? 'text-green-700' : ''}`}>{rupees(e.amount)}</td>
                  <td className="text-right">{rupees(e.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function Profile() {
  const [a] = useAccount();
  if (!a) return <PageSpinner />;
  const rows = [
    ['Business name', a.name], ['Contact person', a.contactPerson], ['Mobile', a.mobile], ['Email', a.email], ['GSTIN', a.gstin], ['Address', a.address],
    ['Vendor discount', `${a.bulkDiscountPercent}%`], ['Minimum order', rupees(a.minBulkOrder)],
    ['Credit limit', rupees(a.creditLimit)], ['Payment terms', a.creditLimit ? `${a.creditDays} days from delivery` : 'Pay with order'],
  ];
  return (
    <div className={`${CARD} max-w-2xl text-sm`}>
      <dl className="divide-y divide-stone-100">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-stone-500">{k}</dt><dd className="text-right font-semibold text-stone-800">{v || '—'}</dd></div>)}
      </dl>
      <Link href="/vendor/support" className="mt-3 inline-block font-bold text-green-700">Ask us to change these details</Link>
    </div>
  );
}
