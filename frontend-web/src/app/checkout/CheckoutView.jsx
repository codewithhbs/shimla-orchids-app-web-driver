'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { MapPin, Plus, Clock, Tag, Wallet, CreditCard, ShieldCheck, Check, X, Zap, ReceiptText, ChevronRight, Banknote } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { get, post, loadScript } from '@/lib/api';
import { rupees, slotLabel } from '@/lib/format';
import { Modal, PageSpinner, Spinner, Empty } from '@/components/ui';
import AddressForm from '@/components/AddressForm';

const CARD = 'rounded-2xl border border-stone-100 bg-white p-4 sm:p-5';
const BTN = 'flex h-12 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 text-base font-bold text-white transition hover:bg-green-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 disabled:active:scale-100';
const option = (on) => `rounded-xl border text-left text-sm transition active:scale-[0.98] ${on ? 'border-green-200 bg-green-50' : 'border-stone-200 bg-white hover:bg-stone-50'}`;

const Radio = ({ on }) => (
  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full transition ${on ? 'scale-110 bg-green-600 text-white' : 'border-2 border-stone-300'}`}>
    {on && <Check className="h-3 w-3" strokeWidth={4} />}
  </span>
);

const Card = ({ icon: I, title, children, right }) => (
  <section className={CARD}>
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-base font-extrabold text-stone-900">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-green-50 text-green-600"><I className="h-5 w-5" /></span>
        {title}
      </h2>
      {right}
    </div>
    {children}
  </section>
);

export default function CheckoutView() {
  const { user, ready, requireLogin, cart, reloadCart, site } = useApp();
  const router = useRouter();
  const [addresses, setAddresses] = useState(null);
  const [address, setAddress] = useState('');
  const [adding, setAdding] = useState(false);
  const [slots, setSlots] = useState([]);
  const [slot, setSlot] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteErr, setQuoteErr] = useState('');
  const [quoting, setQuoting] = useState(false);
  const [method, setMethod] = useState('online');
  const [placing, setPlacing] = useState(false);
  const [balance, setBalance] = useState(0);
  const quoteSeq = useRef(0);
  const payOnline = site?.razorpayEnabled !== false;

  useEffect(() => { if (ready && !user) requireLogin(() => {}); }, [ready, user, requireLogin]);
  useEffect(() => { if (!payOnline) setMethod('cod'); }, [payOnline]);

  const loadAddresses = useCallback(async (pick) => {
    const list = await get('/addresses').catch((e) => { toast.error(e.message); return []; });
    setAddresses(list);
    setAddress((cur) => pick || (list.some((a) => a._id === cur) ? cur : (list.find((a) => a.isDefault) || list[0])?._id || ''));
  }, []);
  useEffect(() => { if (user) loadAddresses(); }, [user, loadAddresses]);
  useEffect(() => { if (user) get('/wallet', { limit: 1 }).then((w) => setBalance(w?.balance || 0)).catch(() => {}); }, [user]);

  const runQuote = useCallback(async (code) => {
    if (!address) return;
    const seq = ++quoteSeq.current;
    setQuoting(true);
    setQuoteErr('');
    try {
      const q = await post('/checkout/quote', { address, ...(code && { coupon: code }) });
      if (seq !== quoteSeq.current) return;
      setQuote(q);
      setCoupon(code || '');
      if (code) toast.success('Coupon applied');
    } catch (e) {
      if (seq !== quoteSeq.current) return;
      if (code) {
        toast.error(e.message);
        setCoupon('');
        await runQuote('');
        return;
      }
      setQuote(null);
      setQuoteErr(e.message);
    } finally {
      if (seq === quoteSeq.current) setQuoting(false);
    }
  }, [address]);
  useEffect(() => { runQuote(coupon); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [address, cart.subtotal]);

  const storeId = quote?.store?._id || quote?.store?.id || quote?.store;
  useEffect(() => {
    if (!storeId) return;
    get('/delivery-slots', { store: storeId })
      .then((s) => { setSlots(s || []); setSlot((cur) => (s?.some((x) => x._id === cur) ? cur : '')); })
      .catch((e) => { console.error(e); setSlots([]); });
  }, [storeId]);

  const openRazorpay = async (order, payment) => {
    await loadScript('https://checkout.razorpay.com/v1/checkout.js');
    return new Promise((resolve) => {
      const rzp = new window.Razorpay({
        key: payment.key, amount: payment.amount, currency: payment.currency, name: payment.name || site.brand?.name,
        description: `Order ${order.number}`, order_id: payment.razorpayOrderId, image: site.brand?.logo || undefined,
        prefill: { name: user?.name, email: user?.email, contact: user?.mobile }, theme: { color: payment.color || '#16a34a' },
        handler: async (r) => {
          try { await post('/payments/verify', r); toast.success('Payment successful!'); resolve(true); }
          catch (e) { toast.error(e.message || 'Payment verification failed'); resolve(false); }
        },
        modal: { ondismiss: () => { toast('Payment not completed. You can retry from your order.', { icon: '⚠️' }); resolve(false); } },
      });
      rzp.on('payment.failed', (r) => toast.error(r.error?.description || 'Payment failed'));
      rzp.open();
    });
  };

  const place = async () => {
    if (method === 'wallet' && balance < (quote?.total || 0)) return toast.error('Wallet balance is not enough');
    if (!address) return toast.error('Select a delivery address');
    if (slots.length && !slot) return toast.error('Choose a delivery slot');
    setPlacing(true);
    let res;
    try {
      res = await post('/orders', { address, paymentMethod: method, ...(slot && { slot }), ...(coupon && { coupon }) });
    } catch (e) {
      toast.error(e.message);
      setPlacing(false);
      return;
    }

    // Order exists from here: always land on the order page
    let success = true;
    try {
      if (method === 'online' && res.payment) success = await openRazorpay(res.order, res.payment);
      else toast.success('Order placed!');
      await reloadCart();
    } catch (e) {
      success = false;
      toast.error(e.message || 'Something went wrong. Check your order.');
    }
    router.replace(`/orders/${res.order._id}${success ? '?placed=1' : ''}`);
  };

  if (!ready || (user && addresses === null)) return <PageSpinner />;
  if (!user) return <div className="container-x"><Empty title="Please log in to checkout"><button className={BTN} onClick={() => requireLogin(() => {})}>Login / Sign up</button></Empty></div>;
  if (!cart.items.length && !placing) return <div className="container-x"><Empty title="Your cart is empty"><Link className={BTN} href="/products">Shop now</Link></Empty></div>;

  const belowMin = quote?.minOrder > quote?.subtotal;
  const blocked = !quote || quoting || placing || belowMin;
  const selected = addresses.find((a) => a._id === address);
  const needSlot = slots.length > 0 && !slot;
  const cta = method === 'online' ? 'Pay now' : 'Place order';

  return (
    <div className="container-x py-4 sm:py-8">
      <h1 className="mb-4 text-xl font-extrabold text-stone-900 sm:text-3xl">Checkout</h1>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px] lg:gap-6">
        <div className="min-w-0 space-y-3">
          <Card
            icon={MapPin}
            title="Delivery address"
            right={
              <button className="flex min-h-11 items-center gap-1 text-sm font-bold text-green-600" onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" /> Add new
              </button>
            }
          >
            {!addresses.length ? (
              <button onClick={() => setAdding(true)} className="w-full rounded-xl border-2 border-dashed border-stone-200 p-6 text-sm font-bold text-green-600 hover:bg-stone-50">
                + Add a delivery address
              </button>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {addresses.map((a) => (
                  <button key={a._id} onClick={() => setAddress(a._id)} aria-pressed={address === a._id} className={`${option(address === a._id)} flex items-start gap-3 p-3`}>
                    <Radio on={address === a._id} />
                    <span className="min-w-0">
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-bold uppercase text-stone-600">{a.label || 'Home'}</span>
                      <span className="mt-1 block font-bold text-stone-800">{a.name} · {a.mobile}</span>
                      <span className="mt-0.5 block text-xs leading-5 text-stone-500">{[a.line1, a.landmark, a.city, a.state, a.pincode].filter(Boolean).join(', ')}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
            {quoteErr && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{quoteErr}</p>}
          </Card>

          <Card icon={Clock} title="Delivery slot">
            {!slots.length ? (
              <p className="flex items-center gap-2 text-sm text-stone-500">
                {storeId ? <><Zap className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" /> Express delivery, as soon as possible.</> : 'Select an address to see slots.'}
              </p>
            ) : (
              <div className="no-scrollbar flex gap-2 overflow-x-auto">
                {slots.map((s) => (
                  <button key={s._id} onClick={() => setSlot(s._id)} aria-pressed={slot === s._id} className={`${option(slot === s._id)} shrink-0 px-4 py-2.5`}>
                    <span className="block font-bold text-stone-800">{slotLabel(s).split(', ')[0]}</span>
                    <span className="block text-xs text-stone-500">{s.start} – {s.end}</span>
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card icon={Wallet} title="Payment method">
            <div className="space-y-2">
              {[
                payOnline && ['online', CreditCard, 'Pay online', 'UPI, cards, netbanking, wallets'],
                balance > 0 && balance >= (quote?.total || 0) && ['wallet', Wallet, 'Shimla Wallet', `Balance ${rupees(balance)}`],
                ['cod', Banknote, 'Cash on delivery', 'Pay cash or UPI at your door'],
              ].filter(Boolean).map(([key, I, title, sub]) => (
                <button key={key} onClick={() => setMethod(key)} aria-pressed={method === key} className={`${option(method === key)} flex w-full items-center gap-3 p-3`}>
                  <I className="h-6 w-6 shrink-0 text-stone-500" />
                  <span className="flex-1">
                    <span className="block font-bold text-stone-800">{title}</span>
                    <span className="block text-xs text-stone-500">{sub}</span>
                  </span>
                  <Radio on={method === key} />
                </button>
              ))}
            </div>
          </Card>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-32 lg:self-start">
          <div className={CARD}>
            <p className="mb-3 flex items-center gap-2 text-base font-extrabold text-stone-900"><Tag className="h-5 w-5 text-green-600" /> Apply coupon</p>
            {coupon ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-green-300 bg-green-50 py-1 pl-3 text-sm text-green-800">
                <span><b>{coupon}</b> applied{quote?.discount ? ` · saved ${rupees(quote.discount)}` : ''}</span>
                <button aria-label="Remove coupon" className="grid h-10 w-10 place-items-center" onClick={() => { setCouponInput(''); setCoupon(''); runQuote(''); }}><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); if (couponInput.trim()) runQuote(couponInput.trim().toUpperCase()); }} className="flex h-12 items-center rounded-xl border border-stone-200 bg-stone-50 focus-within:border-stone-400 focus-within:bg-white">
                <input aria-label="Coupon code" className="h-full w-full min-w-0 bg-transparent px-4 text-sm font-semibold uppercase outline-none placeholder:font-normal placeholder:normal-case" placeholder="Enter code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} />
                <button className="h-full shrink-0 px-4 text-sm font-extrabold text-green-600 disabled:text-stone-300" disabled={!address || quoting || !couponInput.trim()}>APPLY</button>
              </form>
            )}
          </div>

          <div className={CARD}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-stone-900">
              <ReceiptText className="h-5 w-5 text-stone-400" /> Bill details {quoting && <Spinner className="h-4 w-4" />}
            </h2>
            {quote ? (
              <>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-stone-500">Items ({quote.lines?.length || cart.items.length})</span><span>{rupees(quote.subtotal)}</span></div>
                  {quote.discount > 0 && <div className="flex justify-between font-semibold text-green-600"><span>Coupon discount</span><span>− {rupees(quote.discount)}</span></div>}
                  <div className="flex justify-between"><span className="text-stone-500">Delivery</span><span>{quote.deliveryCharge ? rupees(quote.deliveryCharge) : <b className="text-green-600">FREE</b>}</span></div>
                  {quote.tax > 0 && <div className="flex justify-between"><span className="text-stone-500">Taxes</span><span>{rupees(quote.tax)}</span></div>}
                </div>
                <div className="mt-3 flex justify-between border-t border-dashed border-stone-200 pt-3 text-lg font-extrabold text-stone-900"><span>To pay</span><span>{rupees(quote.total)}</span></div>
                {belowMin && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">Minimum order value is {rupees(quote.minOrder)}.</p>}
              </>
            ) : (
              <p className="text-sm text-stone-500">{quoting ? 'Calculating…' : address ? 'Total not available.' : 'Add an address to see the total.'}</p>
            )}
            <button className={`${BTN} mt-4 hidden w-full lg:flex`} disabled={blocked} onClick={place}>
              {placing && <Spinner className="h-4 w-4" />} {cta}{quote && ` · ${rupees(quote.total)}`}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-stone-400"><ShieldCheck className="h-4 w-4" /> Safe & secure payments</p>
          </div>
        </aside>
      </div>

      {/* Mobile sticky pay bar */}
      <div className="sticky bottom-0 z-40 mt-4 rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] lg:hidden">
        {selected && (
          <p className="mb-2 flex items-center gap-1.5 text-xs text-stone-500">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-green-600" />
            <span className="truncate">Delivering to <b className="text-stone-800">{selected.label || 'Home'}</b> · {selected.line1}</span>
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-lg font-extrabold text-stone-900">{quote ? rupees(quote.total) : '—'}</p>
            <p className="text-xs text-stone-500">{needSlot ? 'Choose a slot' : 'To pay'}</p>
          </div>
          <button className={BTN} disabled={blocked} onClick={place}>
            {placing && <Spinner className="h-4 w-4" />} {cta} <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add delivery address" size="max-w-xl">
        <AddressForm onCancel={() => setAdding(false)} onSaved={(a) => { setAdding(false); loadAddresses(a?._id); }} />
      </Modal>
    </div>
  );
}