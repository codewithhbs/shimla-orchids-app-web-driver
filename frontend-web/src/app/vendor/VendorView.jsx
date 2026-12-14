'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Store } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { get } from '@/lib/api';
import { rupees } from '@/lib/format';
import { PageSpinner, Empty } from '@/components/ui';
import BulkOrder from './BulkOrder';
import { Overview, Orders, Statement, Profile } from './Account';
import { BTN } from './shared';

const TABS = [['order', 'Bulk order'], ['overview', 'Overview'], ['orders', 'Orders & invoices'], ['statement', 'Statement'], ['profile', 'Business profile']];

function Login() {
  const { setAuthOpen } = useApp();
  return (
    <div className="mx-auto max-w-md rounded-3xl border border-green-100 bg-green-50 p-8 text-center">
      <Store className="mx-auto h-12 w-12 text-green-700" />
      <h1 className="mt-3 text-2xl font-extrabold text-stone-900">Vendor login</h1>
      <p className="mt-2 text-sm text-stone-600">Bulk orders at vendor prices. Log in with the mobile number registered with us.</p>
      <button onClick={() => setAuthOpen(true)} className={`${BTN} mt-5`}>Login with OTP</button>
    </div>
  );
}

function Portal() {
  const [vendor, setVendor] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('order');
  const [repeat, setRepeat] = useState({ n: 0, lines: null });

  const load = useCallback(() => get('/vendor/me').then(setVendor).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load, tab]); // fresh credit figures on every tab change

  const reorder = (order) => {
    const lines = Object.fromEntries(order.items.map((i) => [i.variant, { name: i.name, label: i.label, price: i.price, quantity: i.quantity }]));
    setRepeat((r) => ({ n: r.n + 1, lines }));
    setTab('order');
  };

  if (err) return <Empty title="Vendor access needed" text={err}><Link href="/contact" className={BTN}>Contact us</Link></Empty>;
  if (!vendor) return <PageSpinner />;

  return (
    <>
      <div className="mb-4">
        <h1 className="text-xl font-extrabold text-stone-900 sm:text-3xl">{vendor.name}</h1>
        <p className="text-sm text-stone-500">
          {[
            vendor.bulkDiscountPercent > 0 && `${vendor.bulkDiscountPercent}% vendor discount`,
            vendor.minBulkOrder > 0 && `minimum ${rupees(vendor.minBulkOrder)}`,
            vendor.creditLimit > 0 && `credit available ${rupees(vendor.available)}`,
          ].filter(Boolean).join(' · ')}
        </p>
      </div>

      <div role="tablist" className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold ${tab === key ? 'bg-green-700 text-white' : 'border border-stone-200 text-stone-600'}`}>{label}</button>
        ))}
      </div>

      {/* kept mounted so the half-built order survives tab changes */}
      <div hidden={tab !== 'order'}><BulkOrder key={repeat.n} vendor={vendor} initialLines={repeat.lines} /></div>
      {tab === 'overview' && <Overview onPaid={load} />}
      {tab === 'orders' && <Orders onReorder={reorder} />}
      {tab === 'statement' && <Statement />}
      {tab === 'profile' && <Profile />}
    </>
  );
}

export default function VendorView() {
  const { user, ready } = useApp();
  return (
    <div className="container-x py-4 sm:py-8">
      {!ready ? <PageSpinner /> : !user ? <Login /> : <Portal key={user._id || user.mobile} />}
    </div>
  );
}
