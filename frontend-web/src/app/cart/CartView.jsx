'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Trash2, Plus, Minus, Truck, AlertCircle, ChevronRight, Loader2, PartyPopper, Bike, ReceiptText } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { rupees, img } from '@/lib/format';
import { Empty, PageSpinner } from '@/components/ui';

const CARD = 'rounded-2xl border border-stone-100 bg-white';
const BTN = 'flex h-12 items-center justify-center gap-1 rounded-xl bg-green-600 px-5 text-base font-bold text-white transition hover:bg-green-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 disabled:active:scale-100';

const motionOk = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function CartItem({ item: i, setQty }) {
  const [busy, setBusy] = useState(false);
  const rowRef = useRef(null);
  const qtyRef = useRef(null);
  const out = i.available === false;
  const max = Math.min(i.maxOrderQty || 50, 50);

  useEffect(() => {
    if (motionOk()) qtyRef.current?.animate?.([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 250 });
  }, [i.quantity]);

  const change = async (n) => {
    if (busy) return;
    setBusy(true);
    const exit = n <= 0 && motionOk()
      ? rowRef.current?.animate?.([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-40px)', opacity: 0 }], { duration: 220, fill: 'forwards' })
      : null;
    try {
      await exit?.finished;
      await setQty(i.variant, n);
    } catch (e) {
      console.error(e);
    } finally {
      exit?.cancel();
      setBusy(false);
    }
  };

  return (
    <div ref={rowRef} className="flex gap-3 p-3 sm:p-4">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-stone-50 sm:h-20 sm:w-20">
        {img(i.image) ? (
          <img src={img(i.image)} alt="" className={`h-full w-full object-cover ${out ? 'opacity-50 grayscale' : ''}`} />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl">🍏</div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-semibold text-stone-800">{i.name}</p>
        <p className="text-xs text-stone-500">{i.label}</p>
        {out && <p className="text-xs font-bold text-red-500">Out of stock</p>}
        <button onClick={() => change(0)} disabled={busy} className="mt-1 flex items-center gap-1 py-1 text-xs font-semibold text-stone-400 hover:text-red-600">
          <Trash2 className="h-3.5 w-3.5" /> Remove
        </button>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <div className="flex h-9 w-24 items-center justify-between overflow-hidden rounded-lg bg-green-600 text-white">
          <button onClick={() => change(i.quantity - 1)} disabled={busy} className="flex h-full flex-1 items-center justify-center active:scale-75" aria-label="Decrease">
            <Minus className="h-4 w-4" />
          </button>
          <span ref={qtyRef} className="flex w-6 justify-center text-sm font-bold">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : i.quantity}
          </span>
          <button onClick={() => change(i.quantity + 1)} disabled={busy || out || i.quantity >= max} className="flex h-full flex-1 items-center justify-center active:scale-75 disabled:opacity-40" aria-label="Increase">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm font-extrabold text-stone-900">{rupees(i.price * i.quantity)}</p>
        {i.mrp > i.price && <p className="-mt-1.5 text-xs text-stone-400 line-through">{rupees(i.mrp * i.quantity)}</p>}
      </div>
    </div>
  );
}

export default function CartView() {
  const { cart, setQty, ready, requireLogin, location, clearCart } = useApp();
  const router = useRouter();

  if (!ready) return <PageSpinner />;
  if (!cart.items.length) {
    return (
      <div className="container-x">
        <Empty icon={ShoppingBag} title="Your cart is empty" text="Add fresh fruits and vegetables to get started.">
          <Link href="/products" className={BTN}>Start shopping</Link>
        </Empty>
      </div>
    );
  }

  const inStock = cart.items.filter((i) => i.available !== false);
  const outCount = cart.items.length - inStock.length;
  const free = location?.freeDeliveryAbove || 0;
  const min = location?.minOrder || 0;
  const left = Math.max(0, free - cart.subtotal);
  const progress = free ? Math.min(100, (cart.subtotal / free) * 100) : 0;
  const mrpTotal = inStock.reduce((s, i) => s + (i.mrp || i.price) * i.quantity, 0);
  const saved = Math.max(0, mrpTotal - cart.subtotal);
  const blocked = !inStock.length || min > cart.subtotal;

  const checkout = () => requireLogin(() => router.push('/checkout'));
  const clear = () => {
    if (window.confirm('Remove all items from your cart?')) clearCart();
  };

  return (
    <div className="container-x py-4 sm:py-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-stone-900 sm:text-3xl">
          My cart <span className="text-sm font-medium text-stone-400">({cart.items.length} {cart.items.length === 1 ? 'item' : 'items'})</span>
        </h1>
        <button onClick={clear} className="min-h-11 text-sm font-semibold text-red-500 hover:text-red-600">Clear cart</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px] lg:gap-6">
        <div className="min-w-0 space-y-3">
          {free > 0 && (
            <div className={`${CARD} p-4`}>
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-green-50 text-green-600">
                  {left > 0 ? <Truck className="h-5 w-5" /> : <PartyPopper className="h-5 w-5" />}
                </span>
                <p className="text-sm font-bold text-stone-800">
                  {left > 0 ? <>Add <span className="text-green-600">{rupees(left)}</span> more for free delivery</> : 'Yay! You get free delivery'}
                </p>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-100">
                <div className="h-full rounded-full bg-green-500 transition-all duration-700" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {outCount > 0 && (
            <div className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
              <AlertCircle className="h-5 w-5 shrink-0" />
              {outCount} {outCount === 1 ? 'item is' : 'items are'} out of stock and will not be ordered.
            </div>
          )}

          <div className={`${CARD} overflow-hidden`}>
            <p className="flex items-center gap-2 border-b border-stone-100 p-3 text-sm font-bold text-stone-800 sm:px-4">
              <Bike className="h-5 w-5 text-green-600" /> Items in your order
            </p>
            <div className="divide-y divide-stone-100">
              {cart.items.map((i) => <CartItem key={i.variant} item={i} setQty={setQty} />)}
            </div>
            <Link href="/products" className="flex min-h-12 items-center justify-center gap-1 border-t border-dashed border-stone-200 text-sm font-bold text-green-600 hover:bg-stone-50">
              <Plus className="h-4 w-4" /> Add more items
            </Link>
          </div>
        </div>

        <aside className="lg:sticky lg:top-32 lg:self-start">
          <div className={`${CARD} p-4 sm:p-5`}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-stone-900">
              <ReceiptText className="h-5 w-5 text-stone-400" /> Bill details
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-stone-500">Items total (MRP)</span><span>{rupees(mrpTotal)}</span></div>
              {saved > 0 && <div className="flex justify-between font-semibold text-green-600"><span>Product discount</span><span>− {rupees(saved)}</span></div>}
              <div className="flex justify-between"><span className="text-stone-500">Delivery</span><span className="text-stone-400">Calculated at checkout</span></div>
            </div>
            <div className="mt-3 flex justify-between border-t border-dashed border-stone-200 pt-3 text-base font-extrabold text-stone-900">
              <span>Subtotal</span><span>{rupees(cart.subtotal)}</span>
            </div>
            {saved > 0 && <p className="mt-3 rounded-xl bg-green-50 p-3 text-center text-sm font-bold text-green-700">You save {rupees(saved)} on this order</p>}
            {min > cart.subtotal && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">Minimum order is {rupees(min)} for your area.</p>}
            <button className={`${BTN} mt-4 hidden w-full lg:flex`} disabled={blocked} onClick={checkout}>
              Proceed to checkout <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile sticky checkout */}
      <div className="sticky bottom-20 z-40 mt-4 rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] lg:hidden">
        {min > cart.subtotal && <p className="mb-2 text-center text-xs font-semibold text-amber-700">Add {rupees(min - cart.subtotal)} more to place the order</p>}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-lg font-extrabold text-stone-900">{rupees(cart.subtotal)}</p>
            <p className="text-xs text-stone-500">Subtotal</p>
          </div>
          <button className={BTN} disabled={blocked} onClick={checkout}>
            Checkout <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}