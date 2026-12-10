'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import { api, post } from '@/lib/api';
import { useApp } from '@/context/Providers';
import { ago } from '@/lib/format';
import { PageSpinner, Empty, Spinner } from '@/components/ui';

export default function NotificationsPage() {
  const { setUnread } = useApp();
  const [rows, setRows] = useState(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setBusy(true);
    api('/notifications', { params: { page, limit: 10 } }).then((r) => { setRows((x) => (page === 1 ? r.data : [...(x || []), ...r.data])); setTotal(r.meta?.total || 0); })
      .catch(() => setRows((x) => x || [])).finally(() => setBusy(false));
  }, [page]);
  useEffect(() => {
    if (!rows?.some((n) => !n.readAt)) return undefined;
    const t = setTimeout(() => post('/notifications/read-all').then(() => setUnread(0)).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [rows, setUnread]);
  if (!rows) return <PageSpinner />;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h1 className="text-xl font-bold">Notifications</h1>{rows.some((n) => !n.readAt) && <span className="flex items-center gap-1 text-sm text-stone-500"><CheckCheck className="h-4 w-4" />Marking as read…</span>}</div>
      {!rows.length ? <div className="card"><Empty icon={Bell} title="You're all caught up" text="Order updates and offers will appear here." /></div> : (
        <div className="card divide-y divide-stone-100">
          {rows.map((n) => {
            const body = (<><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? 'bg-transparent' : 'bg-brand-600'}`} /><div className="min-w-0 flex-1"><p className="font-semibold">{n.title}</p>{n.body && <p className="text-sm text-stone-500">{n.body}</p>}<p className="mt-1 text-xs text-stone-400">{ago(n.createdAt)}</p></div></>);
            return n.order ? <Link key={n._id} href={`/orders/${n.order}`} className="flex gap-3 p-4 hover:bg-stone-50">{body}</Link> : <div key={n._id} className="flex gap-3 p-4">{body}</div>;
          })}
        </div>)}
      {rows.length < total && <button className="btn-outline mx-auto mt-4 flex" disabled={busy} onClick={() => setPage((p) => p + 1)}>{busy && <Spinner className="h-4 w-4" />}Load more</button>}
    </div>
  );
}
