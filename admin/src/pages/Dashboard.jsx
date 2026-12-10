import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, IndianRupee, Bell, Package, Truck, Users, MapPin, MapPinOff, ArrowRight, LifeBuoy } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { useAuth } from '../context/AuthContext.jsx';
import { rupees } from '../lib/format.js';
import { PageHeader, StatCard, PageLoader, Empty } from '../components/ui.jsx';
import { StatusPill } from '../components/cells.jsx';

const iso = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

function SalesChart({ rows, from, to }) {
  const days = useMemo(() => {
    const out = [];
    for (let d = new Date(from); iso(d) <= to; d.setDate(d.getDate() + 1)) {
      const k = iso(d);
      const r = rows.find((x) => x._id === k);
      out.push({ k, total: r?.total || 0, orders: r?.orders || 0 });
    }
    return out;
  }, [rows, from, to]);
  const max = Math.max(1, ...days.map((d) => d.total));
  return (
    <div className="flex h-56 items-end gap-1">
      {days.map((d) => (
        <div key={d.k} className="group relative flex h-full flex-1 flex-col justify-end">
          <div className="rounded-t-md bg-brand-600 transition group-hover:bg-brand-800" style={{ height: `${Math.max(2, (d.total / max) * 100)}%` }} />
          <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2 py-1 text-xs text-white group-hover:block">{d.k.slice(5)} · {rupees(d.total)} · {d.orders} orders</div>
          {days.length <= 31 && <p className="mt-1 text-center text-[10px] text-stone-400">{d.k.slice(8)}</p>}
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { user, can } = useAuth();
  const [span, setSpan] = useState(14);
  const range = useMemo(() => ({ from: daysAgo(span - 1), to: iso(new Date()) }), [span]);
  const dash = can('dashboard.read');
  const { data, loading } = useFetch(dash ? '/dashboard/summary' : null);
  const sales = useFetch(dash ? '/dashboard/sales' : null, range);
  const top = useFetch(dash ? '/dashboard/top-products' : null, range);
  const loc = useFetch(can('customers.read') ? '/location-consents/stats' : null);
  const orders = data?.today?.byStatus?.reduce((a, b) => a + b.count, 0) || 0;
  const periodTotal = (sales.data || []).reduce((a, b) => a + b.total, 0);
  const periodOrders = (sales.data || []).reduce((a, b) => a + b.orders, 0);

  return (
    <>
      <PageHeader title={`Namaste, ${user?.name?.split(' ')[0] || 'Admin'} 👋`} subtitle="Here's what's happening at Shimla Orchards today."
        actions={data?.unseen > 0 && <Link to="/orders?unseen=true" className="btn-primary"><Bell className="h-4 w-4" />{data.unseen} new order{data.unseen > 1 ? 's' : ''}</Link>} />
      {loading && dash ? <PageLoader /> : data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Orders today" value={orders} icon={ShoppingBag} />
          <StatCard label="Revenue today" value={rupees(data.today.revenue)} icon={IndianRupee} sub={`${data.today.delivered} delivered`} />
          <Link to="/orders?unseen=true"><StatCard label="New (unseen)" value={data.unseen} icon={Bell} tone="amber" /></Link>
          <Link to="/inventory?lowStock=true"><StatCard label="Low stock" value={data.lowStock} icon={Package} tone="red" /></Link>
          <StatCard label="Drivers online" value={data.onlineDrivers} icon={Truck} tone="sky" />
          {data.customers != null && <StatCard label="Customers" value={data.customers} icon={Users} tone="stone" />}
          {data.openTickets != null && <Link to="/tickets"><StatCard label="Open tickets" value={data.openTickets} icon={LifeBuoy} tone="amber" /></Link>}
        </div>
      )}

      {dash && (
        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <div className="card p-6 xl:col-span-2">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-semibold">Sales</h2><p className="text-sm text-stone-500">{rupees(periodTotal)} · {periodOrders} delivered orders</p></div>
              <div className="flex rounded-xl border border-stone-200 p-1">{[7, 14, 30].map((n) => <button key={n} onClick={() => setSpan(n)} className={`rounded-lg px-3 py-1 text-xs font-semibold ${span === n ? 'bg-brand-700 text-white' : 'text-stone-500'}`}>{n}d</button>)}</div>
            </div>
            {sales.loading && !sales.data ? <PageLoader /> : <SalesChart rows={sales.data || []} {...range} />}
          </div>
          <div className="card p-6">
            <h2 className="mb-4 text-lg font-semibold">Top products</h2>
            {!top.data?.length ? <Empty text="No sales in this range" /> : (
              <ol className="space-y-3">
                {top.data.slice(0, 8).map((p, i) => (
                  <li key={p._id} className="flex items-center gap-3 text-sm">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">{i + 1}</span>
                    <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p><p className="text-xs text-stone-500">{p.label} · {p.quantity} sold</p></div>
                    <span className="font-semibold tabular-nums">{rupees(p.total)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {data?.today?.byStatus?.length > 0 && (
        <div className="card mt-6 flex flex-wrap gap-3 p-5">
          <span className="text-sm font-semibold text-stone-600">Today by status:</span>
          {data.today.byStatus.map((s) => <Link key={s._id} to={`/orders?status=${s._id}`} className="flex items-center gap-1.5"><StatusPill s={s._id} /><span className="text-sm font-bold">{s.count}</span></Link>)}
        </div>
      )}

      {loc.data && (
        <div className="card mt-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold">Location access</h2><p className="text-sm text-stone-500">From app installs (onboarding & select-location screens)</p></div>
            <Link to="/location-access" className="btn-ghost">View all <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <StatCard label="Allowed" value={loc.data.granted} icon={MapPin} />
            <StatCard label="Not now / denied" value={loc.data.skipped + loc.data.denied + loc.data.blocked} icon={MapPinOff} tone="red" />
            <StatCard label="Grant rate" value={`${loc.data.grantRate}%`} icon={MapPin} tone="sky" sub={`${loc.data.total} devices`} />
          </div>
        </div>
      )}
    </>
  );
}
