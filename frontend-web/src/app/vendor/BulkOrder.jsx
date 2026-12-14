'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { api, get, post } from '@/lib/api';
import { rupees, img, slotLabel } from '@/lib/format';
import { PageSpinner, Spinner, Modal } from '@/components/ui';
import AddressForm from '@/components/AddressForm';
import { CARD, FIELD, BTN, payWithRazorpay } from './shared';

export default function BulkOrder({ vendor, initialLines }) {
  const { user, site } = useApp();
  const router = useRouter();
  const [addresses, setAddresses] = useState(null);
  const [address, setAddress] = useState('');
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lines, setLines] = useState(initialLines || {}); // variant -> { name, label, price, quantity, pack }
  const [units, setUnits] = useState({}); // variant -> chosen bulk unit id
  const [quote, setQuote] = useState(null);
  const [quoteErr, setQuoteErr] = useState('');
  const [slots, setSlots] = useState([]);
  const [slot, setSlot] = useState('');
  const [method, setMethod] = useState('cod');
  const [poNumber, setPoNumber] = useState('');
  const [placing, setPlacing] = useState(false);

  const loadAddresses = useCallback(async (pick) => {
    const list = await get('/addresses').catch((e) => { toast.error(e.message); return []; });
    setAddresses(list);
    setAddress((cur) => pick || cur || (list.find((a) => a.isDefault) || list[0])?._id || '');
  }, []);
  useEffect(() => { loadAddresses(); }, [loadAddresses]);

  useEffect(() => {
    if (!address) return undefined;
    let live = true;
    const t = setTimeout(() => {
      setLoading(true);
      api('/vendor/catalog', { params: { address, page, limit: 30, ...(q.trim() && { q: q.trim() }) } })
        .then((r) => { if (live) { setProducts((old) => (page === 1 ? r.data : [...old, ...r.data])); setTotal(r.meta?.total || 0); } })
        .catch((e) => { if (live) { setProducts([]); toast.error(e.message); } })
        .finally(() => { if (live) setLoading(false); });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [address, q, page]);

  const items = Object.entries(lines).map(([variant, l]) => ({ variant, pack: l.pack, quantity: l.quantity }));
  const key = JSON.stringify(items);

  useEffect(() => {
    setQuote(null);
    setQuoteErr('');
    if (!address || !items.length) return undefined;
    let live = true;
    const t = setTimeout(() => {
      post('/vendor/quote', { address, items })
        .then((r) => { if (live) setQuote(r); })
        .catch((e) => { if (live) setQuoteErr(e.message); });
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [address, key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!quote?.store) return;
    get('/delivery-slots', { store: quote.store })
      .then((s) => { setSlots(s || []); setSlot((cur) => (s?.some((x) => x._id === cur) ? cur : '')); })
      .catch(() => setSlots([]));
  }, [quote?.store]);

  const unitOf = (v) => v.packs.find((k) => k._id === (lines[v._id]?.pack || units[v._id])) || v.packs[0];

  const setLine = (p, v, k, raw) => {
    const quantity = Math.min(Math.max(Math.floor(Number(raw) || 0), 0), k.available);
    setLines((old) => {
      const next = { ...old };
      if (quantity) next[v._id] = { name: p.name, label: k.label, price: k.price, quantity, pack: k._id };
      else delete next[v._id];
      return next;
    });
  };

  const setUnit = (p, v, id) => {
    setUnits((u) => ({ ...u, [v._id]: id }));
    if (lines[v._id]) setLine(p, v, v.packs.find((k) => k._id === id), lines[v._id].quantity);
  };

  const place = async () => {
    if (slots.length && !slot) return toast.error('Choose a delivery slot');
    setPlacing(true);
    try {
      const res = await post('/vendor/orders', { address, items, paymentMethod: method, ...(slot && { slot }), ...(poNumber.trim() && { poNumber: poNumber.trim() }) });
      if (res.payment) {
        await payWithRazorpay(res.payment, { user, site, description: `Order ${res.order.number}`, verify: (r) => post('/payments/verify', r) })
          .catch((e) => toast.error(e.message));
      }
      else toast.success('Bulk order placed!');
      router.push(`/vendor/orders/${res.order._id}`);
    } catch (e) {
      toast.error(e.message);
      setPlacing(false);
    }
  };

  if (addresses === null) return <PageSpinner />;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-3">
          <div className={`${CARD} flex flex-col gap-2 sm:flex-row`}>
            {addresses.length > 0 && (
              <select aria-label="Delivery address" value={address} onChange={(e) => { setAddress(e.target.value); setPage(1); setLines({}); }} className={FIELD}>
                {addresses.map((a) => <option key={a._id} value={a._id}>{a.name} — {[a.line1, a.city, a.pincode].filter(Boolean).join(', ')}</option>)}
              </select>
            )}
            <button onClick={() => setAdding(true)} className="flex shrink-0 items-center justify-center gap-1 rounded-xl border border-stone-200 px-4 py-3 text-sm font-bold text-green-600">
              <Plus className="h-4 w-4" /> Add address
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-stone-400" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search apple, सेब, aloo…" aria-label="Search products" className={`${FIELD} pl-9`} />
          </div>

          <div className={`${CARD} divide-y divide-stone-100 !py-0`}>
            {!products.length && <p className="py-8 text-center text-sm text-stone-500">{loading ? 'Loading…' : address ? 'No products found' : 'Add a delivery address to see products'}</p>}
            {products.flatMap((p) => p.variants.map((v) => {
              const k = unitOf(v);
              return (
                <div key={v._id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-stone-50">{img(p.images?.[0]) && <img src={img(p.images[0])} alt="" className="h-full w-full object-cover" />}</span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-semibold text-stone-800">{p.name} <span className="font-normal text-stone-400">{v.label}</span></span>
                    {p.badges?.length > 0 && <span className="block text-[11px] font-bold text-green-700">{p.badges.join(' · ')}</span>}
                    <span className="block text-xs text-stone-500">{rupees(k.price)} per {k.label} · {k.available ? `${k.available} available` : 'Out of stock'}{k.minQty > 1 && ` · min ${k.minQty}`}</span>
                  </span>
                  <span className="ml-auto flex gap-2">
                    <select aria-label={`Unit for ${p.name} ${v.label}`} value={k._id} onChange={(e) => setUnit(p, v, e.target.value)} className="max-w-36 rounded-lg border border-stone-200 bg-white p-2 text-sm outline-none focus:border-green-600">
                      {v.packs.map((x) => <option key={x._id} value={x._id}>{x.label}</option>)}
                    </select>
                    <input type="number" inputMode="numeric" min="0" max={k.available} disabled={!k.available} value={lines[v._id]?.quantity || ''} onChange={(e) => setLine(p, v, k, e.target.value)} placeholder="Qty" aria-label={`Quantity of ${p.name} ${v.label}`} className="w-20 rounded-lg border border-stone-200 p-2 text-center text-sm outline-none focus:border-green-600" />
                  </span>
                </div>
              );
            }))}
          </div>
          {page * 30 < total && <button onClick={() => setPage(page + 1)} className="w-full rounded-xl border border-stone-200 py-3 text-sm font-bold text-stone-600">Load more</button>}
        </div>

        <aside className="space-y-3 lg:sticky lg:top-32 lg:self-start">
          <div className={`${CARD} text-sm`}>
            <h2 className="mb-2 text-base font-extrabold text-stone-900">Your bulk order</h2>
            {!items.length && <p className="text-stone-500">Enter quantities to build the order.</p>}
            {Object.entries(lines).map(([id, l]) => (
              <div key={id} className="flex items-center gap-2 py-1">
                <span className="min-w-0 flex-1 truncate">{l.name} {l.label} × {l.quantity}</span>
                {quote?.lines?.find((x) => x.variant === id)?.available === false
                  ? <b className="text-red-600">Not available</b>
                  : <b>{rupees((quote?.lines?.find((x) => x.variant === id)?.price ?? l.price) * l.quantity)}</b>}
                <button aria-label={`Remove ${l.name}`} onClick={() => setLines(({ [id]: _, ...rest }) => rest)} className="text-stone-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {quoteErr && <p className="mt-2 rounded-xl bg-red-50 p-3 text-red-700">{quoteErr}</p>}
            {quote && (
              <div className="mt-3 space-y-1 border-t border-dashed border-stone-200 pt-3">
                <div className="flex justify-between"><span>Items</span><span>{rupees(quote.subtotal)}</span></div>
                {quote.discount > 0 && <div className="flex justify-between text-green-600"><span>Vendor discount</span><span>− {rupees(quote.discount)}</span></div>}
                <div className="flex justify-between"><span>Delivery</span><span>{quote.deliveryCharge ? rupees(quote.deliveryCharge) : 'FREE'}</span></div>
                <div className="flex justify-between text-base font-extrabold"><span>Total</span><span>{rupees(quote.total)}</span></div>
                {quote.minOrder > quote.subtotal && <p className="text-red-600">Add {rupees(quote.minOrder - quote.subtotal)} more to reach the minimum.</p>}
              </div>
            )}
          </div>
          {slots.length > 0 && (
            <select aria-label="Delivery slot" value={slot} onChange={(e) => setSlot(e.target.value)} className={FIELD}>
              <option value="">Choose delivery slot</option>
              {slots.map((s) => <option key={s._id} value={s._id}>{slotLabel(s)}</option>)}
            </select>
          )}
          <select aria-label="Payment method" value={method} onChange={(e) => setMethod(e.target.value)} className={FIELD}>
            <option value="cod">Cash / UPI on delivery</option>
            {site?.razorpayEnabled !== false && <option value="online">Pay online (Razorpay)</option>}
            <option value="wallet">Shimla Wallet</option>
            {vendor.creditLimit > 0 && <option value="credit">On credit (udhaar)</option>}
          </select>
          {method === 'credit' && (
            <p className={`text-xs ${vendor.overdue > 0 || quote?.total > vendor.available ? 'text-red-600' : 'text-stone-500'}`}>
              {vendor.overdue > 0 ? `Overdue ${rupees(vendor.overdue)}. Clear it from Overview to order on credit.` : `Credit available: ${rupees(vendor.available)}`}
            </p>
          )}
          <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} maxLength={40} placeholder="Your PO number (optional)" aria-label="PO number" className={FIELD} />
          <button onClick={place} disabled={placing || !quote || quote.minOrder > quote.subtotal || quote.lines?.some((l) => !l.available) || (method === 'credit' && (vendor.overdue > 0 || quote.total > vendor.available))} className={BTN}>
            {placing && <Spinner className="h-4 w-4" />} Place bulk order {quote ? rupees(quote.total) : ''}
          </button>
        </aside>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add address">
        <AddressForm onSaved={(a) => { setAdding(false); loadAddresses(a?._id); }} onCancel={() => setAdding(false)} />
      </Modal>
    </>
  );
}
