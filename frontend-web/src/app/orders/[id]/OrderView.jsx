'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Check, FileText, Phone, MapPin, Clock, Star, XCircle, Headphones, RotateCcw, CreditCard, ClipboardCheck, ThumbsUp, Package, ShoppingBag, Bike, Home, ChevronDown, ArrowLeft, ReceiptText, PartyPopper } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { get, post, loadScript } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { rupees, dateTime, img, telHref, STATUS_LABEL } from '@/lib/format';
import { Modal, PageSpinner, Spinner, Empty } from '@/components/ui';
import RequireLogin from '@/components/RequireLogin';
import StatusBadge from '@/components/StatusBadge';
import RefundRequest, { DestinationPicker } from './RefundRequest';

const FLOW = ['placed', 'accepted', 'processing', 'ready', 'out_for_delivery', 'delivered'];
const ICONS = { placed: ClipboardCheck, accepted: ThumbsUp, processing: Package, ready: ShoppingBag, out_for_delivery: Bike, delivered: Home };
const CARD = 'rounded-2xl border border-stone-100 bg-white p-4 sm:p-5';
const BTN = 'flex h-12 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 text-sm font-bold text-white transition hover:bg-green-500 active:scale-[0.98] disabled:bg-stone-200 disabled:text-stone-400';
const OUTLINE = 'flex h-12 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 text-sm font-bold text-stone-700 transition hover:bg-stone-50 active:scale-[0.98] disabled:opacity-50';
const FIELD = 'w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm outline-none focus:border-stone-400 focus:bg-white';

const time = (d) => new Date(d).toLocaleTimeString('en-IN', { timeStyle: 'short' });
const stepOf = (status) => Math.max(FLOW.indexOf(status === 'completed' ? 'delivered' : status), status === 'pending_payment' ? -1 : 0);

function StatusHero({ order }) {
  const { status, deliveryTime, statusHistory = [] } = order;

  if (['cancelled', 'payment_failed'].includes(status)) {
    const h = statusHistory.find((x) => x.status === status);
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-red-800">
        <XCircle className="h-8 w-8 shrink-0" />
        <div>
          <p className="text-lg font-extrabold">{STATUS_LABEL[status]}</p>
          {h && <p className="text-sm">{dateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</p>}
        </div>
      </div>
    );
  }

  const cur = stepOf(status);
  const done = cur === FLOW.length - 1;
  const I = ICONS[FLOW[cur]] || CreditCard;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-green-50 to-lime-100 p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <span className="relative grid h-14 w-14 shrink-0 place-items-center">
          {!done && cur >= 0 && <span className="absolute inset-0 animate-ping rounded-full bg-green-300 opacity-40 motion-reduce:hidden" />}
          <span className="relative grid h-14 w-14 place-items-center rounded-full bg-white text-green-600 shadow-sm"><I className="h-7 w-7" /></span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-extrabold text-stone-900 sm:text-2xl">{STATUS_LABEL[status]}</p>
          {deliveryTime?.from && !done && (
            <p className="mt-0.5 flex items-start gap-1.5 text-sm font-semibold text-stone-600">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              Expected {dateTime(deliveryTime.from)}{deliveryTime.to ? ` – ${time(deliveryTime.to)}` : ''}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex gap-1">
        {FLOW.map((s, i) => (
          <span key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
            <span className={`block h-full rounded-full bg-green-500 transition-all duration-700 ${i <= cur ? 'w-full' : 'w-0'} ${i === cur && !done ? 'animate-pulse' : ''}`} />
          </span>
        ))}
      </div>
    </div>
  );
}

function Timeline({ status, history = [] }) {
  const cur = stepOf(status);
  return (
    <ol className="pt-3">
      {FLOW.map((s, i) => {
        const done = i <= cur;
        const h = [...history].reverse().find((x) => x.status === s);
        const I = ICONS[s];
        return (
          <li key={s} className="relative flex gap-3 pb-5 last:pb-0">
            {i < FLOW.length - 1 && <span className={`absolute bottom-0 left-[17px] top-9 w-0.5 ${i < cur ? 'bg-green-500' : 'bg-stone-200'}`} />}
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${done ? 'bg-green-600 text-white' : 'bg-stone-100 text-stone-400'}`}>
              {i < cur ? <Check className="h-4 w-4" strokeWidth={3} /> : <I className="h-4 w-4" />}
            </span>
            <div className="pt-1.5">
              <p className={`text-sm font-bold ${done ? 'text-stone-900' : 'text-stone-400'}`}>{STATUS_LABEL[s]}</p>
              {done && h && <p className="text-xs text-stone-500">{dateTime(h.at)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Detail({ id }) {
  const { site, user, isVendor, ordersPath, supportPath } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const [data, setData] = useState(null);
  const [track, setTrack] = useState(null);
  const [err, setErr] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [refundTo, setRefundTo] = useState('wallet');
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState('');
  const [showSteps, setShowSteps] = useState(true);
  // "Cancel order" in the vendor portal opens this page with ?cancel=1
  useEffect(() => { if (new URLSearchParams(window.location.search).get('cancel')) setCancelOpen(true); }, []);
  const welcomed = useRef(false);

  const load = useCallback(async () => {
    try {
      const [d, t] = await Promise.all([get(`/orders/${id}`), get(`/orders/${id}/track`).catch(() => null)]);
      setData(d);
      setTrack(t);
    } catch (e) {
      setErr(e.message);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (params.get('placed') && !welcomed.current) {
      welcomed.current = true;
      router.replace(`${ordersPath}/${id}`, { scroll: false });
    }
  }, [params, id, router, ordersPath]);

  useEffect(() => {
    const s = getSocket();
    if (!s) return undefined;
    const join = () => s.emit('order:join', id, () => {});
    join();
    s.on('connect', join);
    const onStatus = (p) => { if (!p.orderId || p.orderId === id) load(); };
    const onLoc = (p) => { if (p.orderId === id) setTrack((t) => (t ? { ...t, location: { lat: p.lat, lng: p.lng, at: p.at } } : t)); };
    s.on('order:status', onStatus);
    s.on('driver:location', onLoc);
    return () => {
      s.emit('order:leave', id);
      s.off('connect', join);
      s.off('order:status', onStatus);
      s.off('driver:location', onLoc);
    };
  }, [id, load]);

  if (err && !data) return <Empty title="Order not found" text={err}><Link href={isVendor ? '/vendor?tab=orders' : '/orders'} className={BTN}>My orders</Link></Empty>;
  if (!data) return <PageSpinner />;

  const { order, refunds } = data;
  const a = order.addressSnapshot || {};
  const canCancel = ['pending_payment', 'placed', 'accepted'].includes(order.status);
  const delivered = ['delivered', 'completed'].includes(order.status);
  const stopped = ['cancelled', 'payment_failed'].includes(order.status);
  const needsPay = order.paymentMethod === 'online' && order.status === 'pending_payment' && order.paymentStatus !== 'paid';
  const loc = track?.location;

  const cancel = async () => {
    setBusy('cancel');
    try {
      await post(`/orders/${id}/cancel`, { refundTo, ...(reason && { reason }) });
      toast.success('Order cancelled');
      setCancelOpen(false);
      load();
    } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };

  const invoice = async () => {
    // Open the tab on click so mobile browsers do not block it
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    setBusy('invoice');
    try {
      const { url } = await get(`/orders/${id}/invoice`);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (e) {
      tab?.close();
      toast.error(e.message);
    } finally { setBusy(''); }
  };

  const pay = async () => {
    setBusy('pay');
    try {
      const { payment } = await post(`/orders/${id}/pay`);
      await loadScript('https://checkout.razorpay.com/v1/checkout.js');
      const rzp = new window.Razorpay({
        key: payment.key, amount: payment.amount, currency: payment.currency, name: payment.name || site.brand?.name, order_id: payment.razorpayOrderId,
        description: `Order ${order.number}`, prefill: { name: user?.name, email: user?.email, contact: user?.mobile }, theme: { color: payment.color || '#16a34a' },
        handler: async (r) => {
          try { await post('/payments/verify', r); toast.success('Payment successful!'); load(); }
          catch (e) { toast.error(e.message); }
        },
      });
      rzp.on('payment.failed', (r) => toast.error(r.error?.description || 'Payment failed'));
      rzp.open();
    } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    setBusy('review');
    try {
      await post(`/orders/${id}/review`, { rating: review.rating, ...(review.product && { product: review.product }), ...(review.comment && { comment: review.comment }) });
      toast.success('Thanks for your review!');
      setReview(null);
    } catch (er) { toast.error(er.message); } finally { setBusy(''); }
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-stone-900 sm:text-2xl">Order #{order.number}</h1>
          <p className="text-xs text-stone-500">Placed {dateTime(order.createdAt)} · {order.items.length} {order.items.length === 1 ? 'item' : 'items'}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_360px] lg:gap-6">
        <div className="min-w-0 space-y-3">
          {welcomed.current && !needsPay && !stopped && (
            <div className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4">
              <PartyPopper className="h-8 w-8 shrink-0 animate-bounce text-amber-500 motion-reduce:animate-none" />
              <div>
                <p className="font-extrabold text-stone-900">Order placed successfully!</p>
                <p className="text-sm text-stone-600">We will notify you at every step.</p>
              </div>
            </div>
          )}

          {needsPay && (
            <div className="flex flex-col gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold">Payment pending. Complete it to confirm your order.</p>
              <button onClick={pay} className={BTN} disabled={busy === 'pay'}>
                {busy === 'pay' ? <Spinner className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />} Pay {rupees(order.total)}
              </button>
            </div>
          )}

          <StatusHero order={order} />

          {track?.deliveryOtp && !delivered && !stopped && (
            <div className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
              <div>
                <p className="text-sm font-extrabold text-stone-900">Delivery OTP</p>
                <p className="text-xs text-stone-500">Share it with the delivery partner</p>
              </div>
              <div className="flex gap-1.5">
                {String(track.deliveryOtp).split('').map((d, i) => (
                  <span key={i} className="grid h-10 w-9 place-items-center rounded-lg bg-green-50 text-lg font-extrabold text-stone-900">{d}</span>
                ))}
              </div>
            </div>
          )}

          {track?.driver && !stopped && (
            <div className="overflow-hidden rounded-2xl border border-stone-100 bg-white">
              <div className="flex items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-green-50 text-green-600"><Bike className="h-5 w-5" /></span>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-stone-900">{track.driver.name}</p>
                    <p className="text-xs text-stone-500">Your delivery partner{loc?.at ? ` · updated ${time(loc.at)}` : ''}</p>
                  </div>
                </div>
                <a href={telHref(track.driver.mobile)} className={OUTLINE}><Phone className="h-4 w-4 text-green-600" /> Call</a>
              </div>
              {loc && !delivered && <iframe title="Live location" className="h-56 w-full border-0 sm:h-72" loading="lazy" src={`https://maps.google.com/maps?q=${loc.lat},${loc.lng}&z=15&output=embed`} />}
            </div>
          )}

          {!stopped && (
            <div className={CARD}>
              <button onClick={() => setShowSteps(!showSteps)} aria-expanded={showSteps} className="flex min-h-11 w-full items-center justify-between font-extrabold text-stone-900">
                Order timeline
                <ChevronDown className={`h-5 w-5 text-stone-400 transition duration-300 ${showSteps ? 'rotate-180' : ''}`} />
              </button>
              {showSteps && <Timeline status={order.status} history={order.statusHistory} />}
            </div>
          )}

          <div className={CARD}>
            <h2 className="mb-1 font-extrabold text-stone-900">Items in this order</h2>
            <div className="divide-y divide-stone-100">
              {order.items.map((i) => (
                <div key={i.variant} className="flex items-center gap-3 py-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-stone-50">
                    {img(i.image) ? <img src={img(i.image)} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center">🍏</div>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold text-stone-800">{i.name}</p>
                    <p className="text-xs text-stone-500">{i.label} × {i.quantity}</p>
                  </div>
                  <p className="text-sm font-extrabold">{rupees(i.total)}</p>
                </div>
              ))}
            </div>
            {delivered && !isVendor && (
              <button onClick={() => setReview({ rating: 5, comment: '' })} className={`${OUTLINE} mt-2 w-full`}>
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> Rate this order
              </button>
            )}
          </div>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-32 lg:self-start">
          <div className={`${CARD} text-sm`}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-stone-900"><ReceiptText className="h-5 w-5 text-stone-400" /> Bill details</h2>
            <div className="space-y-2">
              <div className="flex justify-between"><span className="text-stone-500">Items</span><span>{rupees(order.subtotal)}</span></div>
              {order.discount > 0 && <div className="flex justify-between font-semibold text-green-600"><span>Discount</span><span>− {rupees(order.discount)}</span></div>}
              <div className="flex justify-between"><span className="text-stone-500">Delivery</span><span>{order.deliveryCharge ? rupees(order.deliveryCharge) : <b className="text-green-600">FREE</b>}</span></div>
              {order.tax > 0 && <div className="flex justify-between"><span className="text-stone-500">Taxes</span><span>{rupees(order.tax)}</span></div>}
              <div className="flex justify-between border-t border-dashed border-stone-200 pt-3 text-base font-extrabold"><span>Total</span><span>{rupees(order.total)}</span></div>
              <p className="text-xs text-stone-500">{{ cod: 'Cash on delivery', wallet: 'Shimla Wallet', credit: 'Vendor credit' }[order.paymentMethod] || 'Online payment'} · <span className="capitalize">{order.paymentStatus.replaceAll('_', ' ')}</span></p>
            </div>
            {refunds?.map((r) => (
              <p key={r._id} className="mt-3 flex items-start gap-2 rounded-xl bg-sky-50 p-2.5 text-xs text-sky-900">
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>
                  Refund {rupees(r.amount)} · {r.status} · to {{ wallet: 'wallet', coupon: 'coupon code' }[r.destination] || 'original payment'}
                  {r.couponCode && <span className="block font-bold">Coupon {r.couponCode} · use at checkout on orders above {rupees(r.amount)}</span>}
                  {r.items?.length > 0 && <span className="block text-sky-700">{r.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</span>}
                </span>
              </p>
            ))}
          </div>

          <div className={`${CARD} text-sm`}>
            <p className="mb-2 flex items-center gap-2 font-extrabold text-stone-900"><MapPin className="h-4 w-4 text-green-600" /> Delivering to</p>
            <p className="font-semibold">{a.name} · {a.mobile}</p>
            <p className="text-xs leading-5 text-stone-500">{[a.line1, a.landmark, a.city, a.state, a.pincode].filter(Boolean).join(', ')}</p>
          </div>

          <div className="grid gap-2">
            {delivered && (
              <button onClick={invoice} className={OUTLINE} disabled={busy === 'invoice'}>
                {busy === 'invoice' ? <Spinner className="h-4 w-4" /> : <FileText className="h-4 w-4" />} Download invoice
              </button>
            )}
            {delivered && <RefundRequest orderId={id} version={refunds?.length} onDone={load} />}
            {delivered && order.paymentMethod === 'credit' && (
              <Link href={`${supportPath}?order=${order._id}&subject=${encodeURIComponent(`Return request · ${order.number}`)}`} className={OUTLINE}>Request return</Link>
            )}
            <Link href={`${supportPath}?order=${order._id}`} className={OUTLINE}><Headphones className="h-4 w-4" /> Need help with this order?</Link>
            {canCancel && <button onClick={() => setCancelOpen(true)} className="h-12 rounded-xl text-sm font-bold text-red-600 hover:bg-red-50">Cancel order</button>}
          </div>
        </aside>
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this order?">
        <p className="mb-3 text-sm text-stone-500">{order.paymentStatus === 'paid' && order.paymentMethod === 'wallet' ? 'The amount goes back to your Shimla Wallet instantly.' : order.paymentMethod === 'credit' ? 'No money is charged. The amount returns to your credit limit.' : 'This cannot be undone.'}</p>
        {order.paymentStatus === 'paid' && order.paymentMethod === 'online' && (
          <div className="mb-4"><DestinationPicker options={['wallet', 'original']} value={refundTo} onChange={setRefundTo} /></div>
        )}
        <select aria-label="Cancel reason" className={`${FIELD} mb-4`} value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Select a reason (optional)</option>
          {['Ordered by mistake', 'Delivery time too late', 'Want to change items', 'Found a better price', 'Other'].map((r) => <option key={r}>{r}</option>)}
        </select>
        <div className="flex gap-2">
          <button className={`${OUTLINE} flex-1`} onClick={() => setCancelOpen(false)}>Keep order</button>
          <button className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60" onClick={cancel} disabled={busy === 'cancel'}>
            {busy === 'cancel' && <Spinner className="h-4 w-4" />} Cancel order
          </button>
        </div>
      </Modal>

      <Modal open={!!review} onClose={() => setReview(null)} title="Rate your order">
        {review && (
          <form onSubmit={submitReview} className="space-y-4">
            <select aria-label="Rate for" className={FIELD} value={review.product || ''} onChange={(e) => setReview({ ...review, product: e.target.value })}>
              <option value="">Overall order</option>
              {order.items.map((i) => i.product && <option key={i.variant} value={i.product}>{i.name}</option>)}
            </select>
            <div className="flex justify-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} aria-label={`${n} star`} onClick={() => setReview({ ...review, rating: n })} className="p-1 transition hover:scale-110 active:scale-90">
                  <Star className={`h-9 w-9 ${n <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />
                </button>
              ))}
            </div>
            <textarea className={`${FIELD} min-h-24`} placeholder="Tell us more (optional)" maxLength={1000} value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} />
            <button className={`${BTN} w-full`} disabled={busy === 'review'}>
              {busy === 'review' && <Spinner className="h-4 w-4" />} Submit review
            </button>
          </form>
        )}
      </Modal>
    </>
  );
}

export default function OrderView({ id }) {
  const { isVendor } = useApp();
  return (
    <div className="container-x py-4 sm:py-8">
      <Link href={isVendor ? '/vendor?tab=orders' : '/orders'} className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-green-600">
        <ArrowLeft className="h-4 w-4" /> All orders
      </Link>
      <RequireLogin title="Log in to see this order"><Detail id={id} /></RequireLogin>
    </div>
  );
}
