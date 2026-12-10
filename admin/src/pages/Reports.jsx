import { useState } from 'react';
import { Download, Boxes, Truck, Factory, Store } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, PageLoader, Empty, StatCard } from '../components/ui.jsx';
import { RefSelect } from '../components/form.jsx';
import { rupees, dateTime } from '../lib/format.js';
import { csv } from '../lib/labels.js';

const TABS = [
  { id: 'stock', label: 'Stock', icon: Boxes, perm: 'inventory.read' },
  { id: 'drivers', label: 'Drivers', icon: Truck, perm: 'dashboard.read' },
  { id: 'supplier', label: 'Supplier ledger', icon: Factory, perm: 'payments.read' },
  { id: 'vendor', label: 'Vendor settlement', icon: Store, perm: 'payments.read' },
];
const r = (v) => (v / 100).toFixed(2);

function Table({ cols, rows }) {
  if (!rows?.length) return <Empty text="No data for this range" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr>{cols.map((c) => <th key={c[0]} className="th">{c[0]}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i} className="border-t border-stone-100">{cols.map((c) => <td key={c[0]} className="td">{c[2] ? c[2](row) : c[1](row)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function Reports() {
  const { can } = useAuth();
  const tabs = TABS.filter((t) => can(t.perm));
  const [tab, setTab] = useState(tabs[0]?.id);
  const [range, setRange] = useState({ from: '', to: '' });
  const [supplier, setSupplier] = useState(null);
  const [vendor, setVendor] = useState(null);
  const [couponBy, setCouponBy] = useState('');
  const p = Object.fromEntries(Object.entries(range).filter(([, v]) => v));

  const stock = useFetch(tab === 'stock' ? '/reports/stock' : null);
  const drivers = useFetch(tab === 'drivers' ? '/reports/drivers' : null, p);
  const ledger = useFetch(tab === 'supplier' && supplier ? `/reports/suppliers/${supplier._id || supplier}` : null, p);
  const settle = useFetch(tab === 'vendor' && vendor ? `/reports/vendors/${vendor._id || vendor}` : null, { ...p, ...(couponBy && { couponBy }) });

  const STOCK = [['Store', (x) => x.store], ['Product', (x) => x.product], ['Variant', (x) => x.variant], ['Stock', (x) => x.stock], ['Reserved', (x) => x.reserved], ['Value (₹)', (x) => r(x.value), (x) => rupees(x.value)]];
  const DRV = [['Driver', (x) => x.driver?.name], ['Mobile', (x) => x.driver?.mobile], ['Deliveries', (x) => x.deliveries], ['Earned (₹)', (x) => r(x.earned), (x) => rupees(x.earned)], ['Pending payout (₹)', (x) => r(x.pending), (x) => rupees(x.pending)], ['COD cash (₹)', (x) => r(x.cash), (x) => rupees(x.cash)]];
  const LED = [['Date', (x) => dateTime(x.date)], ['Type', (x) => x.type], ['Reference', (x) => x.ref], ['Amount (₹)', (x) => r(x.amount), (x) => <span className={x.amount < 0 ? 'text-brand-700' : 'text-red-600'}>{rupees(Math.abs(x.amount))} {x.amount < 0 ? 'paid' : 'due'}</span>]];

  const exportBtn = (rows, cols, name) => rows?.length > 0 && <button className="btn-ghost" onClick={() => csv(rows, cols, name)}><Download className="h-4 w-4" />CSV</button>;

  return (
    <>
      <PageHeader title="Reports" subtitle="Export-ready reports. Amounts in ₹." />
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === id ? 'bg-brand-700 text-white' : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'}`}><Icon className="h-4 w-4" />{label}</button>)}
      </div>
      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-4">
          {tab !== 'stock' && <><input type="date" className="input w-auto" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /><span className="text-stone-400">→</span><input type="date" className="input w-auto" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></>}
          {tab === 'supplier' && <div className="w-72"><RefSelect endpoint="/suppliers" value={supplier} onChange={setSupplier} placeholder="Select supplier" /></div>}
          {tab === 'vendor' && <><div className="w-72"><RefSelect endpoint="/vendors" value={vendor} onChange={setVendor} placeholder="Select vendor" /></div>
            <select className="input w-auto" value={couponBy} onChange={(e) => setCouponBy(e.target.value)}><option value="">Coupon borne by (setting)</option><option value="vendor">Vendor</option><option value="platform">Platform</option></select></>}
          <div className="ml-auto">
            {tab === 'stock' && exportBtn(stock.data, STOCK, 'stock-report.csv')}
            {tab === 'drivers' && exportBtn(drivers.data, DRV, 'driver-report.csv')}
            {tab === 'supplier' && exportBtn(ledger.data?.entries, LED, `supplier-ledger-${ledger.data?.supplier?.name || ''}.csv`)}
          </div>
        </div>
        {tab === 'stock' && (stock.loading && !stock.data ? <PageLoader /> : <Table cols={STOCK} rows={stock.data} />)}
        {tab === 'drivers' && (drivers.loading && !drivers.data ? <PageLoader /> : <Table cols={DRV} rows={drivers.data} />)}
        {tab === 'supplier' && (!supplier ? <Empty text="Pick a supplier" /> : ledger.loading && !ledger.data ? <PageLoader /> : ledger.data && (
          <><div className="p-4"><StatCard label={`${ledger.data.supplier.name} — balance due`} value={rupees(ledger.data.balanceDue)} tone="red" /></div><Table cols={LED} rows={ledger.data.entries} /></>
        ))}
        {tab === 'vendor' && (!vendor ? <Empty text="Pick a vendor" /> : settle.loading && !settle.data ? <PageLoader /> : settle.data && (
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Orders" value={settle.data.orders} sub={`${settle.data.quantity} units`} />
            <StatCard label="Gross sales" value={rupees(settle.data.sales)} tone="sky" />
            <StatCard label="Coupon share" value={rupees(settle.data.couponDiscount)} tone="amber" sub={`borne by ${settle.data.couponBorneBy}`} />
            <StatCard label="Refunds" value={rupees(settle.data.refunds)} tone="red" />
            <StatCard label="Net sales" value={rupees(settle.data.netSales)} />
            <StatCard label="Commission" value={rupees(settle.data.commission)} tone="stone" />
            <StatCard label="Payable to vendor" value={rupees(settle.data.payable)} tone="brand" />
          </div>
        ))}
      </div>
    </>
  );
}
