'use client';
import { useEffect, useState } from 'react';
import { get } from '@/lib/api';
import { rupees, dateTime } from '@/lib/format';
import { PageSpinner, Empty } from '@/components/ui';

export default function WalletView() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { get('/wallet', { limit: 50 }).then(setData).catch((e) => setErr(e.message)); }, []);

  if (err) return <Empty title="Could not load wallet" text={err} />;
  if (!data) return <PageSpinner />;

  return (
    <>
      <h1 className="mb-4 text-xl font-bold">My wallet</h1>
      <div className="rounded-2xl bg-gradient-to-br from-green-700 to-green-600 p-5 text-white">
        <p className="text-sm text-white/80">Wallet balance</p>
        <p className="text-3xl font-extrabold">{rupees(data.balance)}</p>
        <p className="mt-1 text-xs text-white/80">Use it at checkout. Refunds land here instantly.</p>
      </div>
      <div className="mt-4 divide-y divide-stone-100 rounded-2xl border border-stone-100 bg-white px-4">
        {!data.transactions?.length && <p className="py-6 text-center text-sm text-stone-500">No transactions yet</p>}
        {data.transactions?.map((t) => (
          <div key={t._id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-semibold text-stone-800">{t.note || t.reason}</p>
              <p className="text-xs text-stone-500">{dateTime(t.createdAt)}</p>
            </div>
            <p className={`font-extrabold ${t.type === 'credit' ? 'text-green-600' : 'text-stone-900'}`}>{t.type === 'credit' ? '+' : '−'} {rupees(t.amount)}</p>
          </div>
        ))}
      </div>
    </>
  );
}
