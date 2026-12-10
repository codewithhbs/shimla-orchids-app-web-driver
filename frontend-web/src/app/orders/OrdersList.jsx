'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, ChevronRight } from 'lucide-react';
import { get, api } from '@/lib/api';
import { rupees, dateTime, img } from '@/lib/format';
import { PageSpinner, Empty, Spinner } from '@/components/ui';
import RequireLogin from '@/components/RequireLogin';
import StatusBadge from '@/components/StatusBadge';

function List() {
  const [rows, setRows] = useState(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setBusy(true);
    api('/orders', { params: { page, limit: 15 } }).then((r) => {
      setRows((x) => (page === 1 ? r.data : [...(x || []), ...r.data]));
      setMore(r.meta ? page < (r.meta.pages || Math.ceil(r.meta.total / (r.meta.limit || 15))) : false);
    }).catch(() => setRows((x) => x || [])).finally(() => setBusy(false));
  }, [page]);
  if (!rows) return <PageSpinner />;
  if (!rows.length) return <Empty icon={Package} title="No orders yet" text="Your orders will show up here."><Link href="/products" className="btn-primary">Start shopping</Link></Empty>;
  return (
    <div className="space-y-3">
      {rows.map((o) => (
        <Link key={o._id} href={`/orders/${o._id}`} className="card flex items-center gap-4 p-4 transition hover:shadow-md">
          <div className="flex -space-x-3">{o.items?.slice(0, 3).map((i, k) => <div key={k} className="h-12 w-12 overflow-hidden rounded-xl border-2 border-white bg-cream">{img(i.image) ? <img src={img(i.image)} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center">🍏</div>}</div>)}</div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><p className="font-bold">#{o.number}</p><StatusBadge status={o.status} /></div>
            <p className="mt-1 text-sm text-stone-500">{dateTime(o.createdAt)} · {o.items?.length || 0} items · {o.paymentMethod === 'cod' ? 'COD' : 'Online'}</p>
          </div>
          <p className="font-extrabold">{rupees(o.total)}</p><ChevronRight className="h-5 w-5 text-stone-300" />
        </Link>))}
      {more && <button className="btn-outline mx-auto flex" disabled={busy} onClick={() => setPage((p) => p + 1)}>{busy && <Spinner className="h-4 w-4" />}Load more</button>}
    </div>
  );
}
export default function OrdersList() {
  return <div className="container-x max-w-3xl py-8"><h1 className="mb-6 text-2xl font-extrabold sm:text-3xl">My orders</h1><RequireLogin title="Log in to see your orders"><List /></RequireLogin></div>;
}
