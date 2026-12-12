'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Plus, Minus, ChevronDown, Check, Loader2 } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { rupees, off, img, badgeColor } from '@/lib/format';

const canAnimate = (el) =>
  !!el?.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pop = (el, scale = 1.15) => {
  if (!canAnimate(el)) return;
  el.animate(
    [{ transform: 'scale(1)' }, { transform: `scale(${scale})` }, { transform: 'scale(0.96)' }, { transform: 'scale(1)' }],
    { duration: 350, easing: 'ease-out' }
  );
};

// Product image flies from the button to the header cart
const flyToCart = (from, src) => {
  if (!src || !canAnimate(from)) return;
  const cart = [...document.querySelectorAll('[data-cart], a[href="/cart"]')].find((el) => el.getBoundingClientRect().width > 0);
  if (!cart) return;

  const a = from.getBoundingClientRect();
  const b = cart.getBoundingClientRect();
  const dot = document.createElement('img');
  dot.src = src;
  dot.alt = '';
  Object.assign(dot.style, {
    position: 'fixed',
    left: `${a.left + a.width / 2 - 24}px`,
    top: `${a.top + a.height / 2 - 24}px`,
    width: '48px',
    height: '48px',
    borderRadius: '9999px',
    objectFit: 'cover',
    border: '2px solid #16a34a',
    background: '#fff',
    zIndex: '9999',
    pointerEvents: 'none',
  });
  document.body.appendChild(dot);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);

  const anim = dot.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 80}px) scale(0.9)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0.4 },
    ],
    { duration: 700, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
  );
  anim.onfinish = () => {
    dot.remove();
    pop(cart, 1.3);
  };
  anim.oncancel = () => dot.remove();
};

export function QtyButton({ variant, product, size = 'sm', full }) {
  const { qtyOf, setQty } = useApp();
  const q = qtyOf(variant._id);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const boxRef = useRef(null);
  const numRef = useRef(null);
  const adding = useRef(false);
  const prev = useRef(q);

  // Animate only when quantity really changes in the cart
  useEffect(() => {
    if (q === prev.current) return;
    const up = q > prev.current;
    prev.current = q;
    pop(numRef.current, 1.5);
    if (up && adding.current) {
      adding.current = false;
      pop(boxRef.current);
      flyToCart(boxRef.current, img(product.images?.[0]));
      setAdded(true);
    }
  }, [q, product]);

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 1100);
    return () => clearTimeout(t);
  }, [added]);

  const change = async (n) => {
    adding.current = n > q;
    setBusy(true);
    try {
      await setQty(variant._id, n, { name: product.name, label: variant.label, price: variant.price, mrp: variant.mrp, image: product.images?.[0], slug: product.slug });
    } catch (e) {
      adding.current = false;
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  const h = size === 'lg' ? 'h-12 text-base' : 'h-9 text-sm';
  const w = full ? 'w-full' : 'w-20 sm:w-24';

  if (!variant.available) {
    return <span className={`flex ${h} ${w} shrink-0 items-center justify-center rounded-lg bg-stone-100 text-[11px] font-semibold text-stone-400`}>Sold out</span>;
  }

  return (
    <div ref={boxRef} className={`relative ${w} shrink-0`}>
      <span
        aria-live="polite"
        className={`pointer-events-none absolute -top-7 right-0 z-20 flex items-center gap-1 whitespace-nowrap rounded-full bg-stone-900 px-2 py-1 text-[11px] font-semibold text-white transition-all duration-300 ${added ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
      >
        {added && (<><Check className="h-3 w-3 text-green-400" /> Added</>)}
      </span>

      {!q ? (
        <button
          disabled={busy}
          onClick={() => change(1)}
          className={`flex ${h} w-full items-center justify-center rounded-lg border border-green-600 bg-green-50 font-extrabold text-green-700 transition hover:bg-green-600 hover:text-white active:scale-90`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'ADD'}
        </button>
      ) : (
        <div className={`flex ${h} w-full items-center justify-between overflow-hidden rounded-lg bg-green-600 font-bold text-white`}>
          <button disabled={busy} onClick={() => change(q - 1)} className="flex h-full flex-1 items-center justify-center transition active:scale-75" aria-label="Decrease">
            <Minus className="h-4 w-4" />
          </button>
          <span ref={numRef} className="flex min-w-5 items-center justify-center">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : q}
          </span>
          <button disabled={busy || q >= Math.min(variant.available, product.maxOrderQty || 50, 50)} onClick={() => change(q + 1)} className="flex h-full flex-1 items-center justify-center transition active:scale-75 disabled:opacity-40" aria-label="Increase">
            <Plus className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

// Fade-up when a card scrolls into view
const useReveal = () => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!canAnimate(el) || el.getBoundingClientRect().top < window.innerHeight) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.animate(
        [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 450, easing: 'ease-out' }
      );
      io.disconnect();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
};

export default function ProductCard({ p }) {
  const vs = p.variants || [];
  const [vid, setVid] = useState(vs.find((v) => v.available)?._id || vs[0]?._id);
  const v = vs.find((x) => x._id === vid) || vs[0];
  const pct = v ? off(v.mrp, v.price) : 0;
  const save = v && pct > 0 ? v.mrp - v.price : 0;
  const { qtyOf } = useApp();
  const inCart = v ? qtyOf(v._id) > 0 : false;
  const src = img(p.images?.[0]);
  const ref = useReveal();

  return (
  <div
  ref={ref}
  className="group flex h-full flex-col rounded-2xl bg-white p-2 shadow-[0_2px_10px_rgba(0,0,0,0.06)] ring-1 ring-stone-100 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(0,0,0,0.10)]"
>
      <div className="relative">
        <Link
          href={`/products/${p.slug}`}
          className={`block aspect-square overflow-hidden rounded-2xl border bg-stone-50 transition ${inCart ? 'border-green-500 ring-2 ring-green-100' : 'border-stone-100'}`}
        >
          {src ? (
            <img src={src} alt={p.name} loading="lazy" className={`h-full w-full object-cover transition duration-500 group-hover:scale-110 ${v && !v.available ? 'opacity-60 grayscale' : ''}`} />
          ) : (
            <div className="flex h-full items-center justify-center text-5xl">🍏</div>
          )}
        </Link>

        {p.badges?.length > 0 && (
          <div className="pointer-events-none absolute left-1.5 top-1.5 flex max-w-[65%] flex-col items-start gap-1">
            {p.badges.slice(0, 2).map((b) => <span key={b} className={`max-w-full truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white shadow ${badgeColor(b)}`}>{b}</span>)}
          </div>
        )}

        {v?.available > 0 && v.available <= 5 && (
          <span className="pointer-events-none absolute right-1.5 top-1.5 animate-pulse rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
            Only {v.available} left
          </span>
        )}

        {v && (
          <div className="absolute bottom-2 right-2 rounded-lg shadow-md">
            <QtyButton key={v._id} variant={v} product={p} />
          </div>
        )}
      </div>

      {v ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <span className="rounded-md bg-green-600 px-1.5 py-0.5 text-sm font-extrabold text-white">{rupees(v.price)}</span>
          {pct > 0 && <span className="text-xs text-stone-400 line-through">{rupees(v.mrp)}</span>}
        </div>
      ) : (
        <span className="mt-2 text-xs text-stone-400">Unavailable</span>
      )}

      <p className="mt-1 min-h-4 border-b border-dashed border-stone-200 pb-1 text-[11px] font-extrabold uppercase text-green-600">
        {save > 0 ? `Save ${rupees(save)} · ${pct}% off` : ''}
      </p>

<Link
  href={`/products/${p.slug}`}
  className="mt-1.5 line-clamp-2 text-sm font-semibold leading-5 text-stone-800 hover:text-green-700 "
>
  {p.name}
</Link>
      {vs.length > 1 ? (
     <div className="relative mt-1 pt-1 sm:mt-auto">
          <select aria-label="Select pack size" value={vid} onChange={(e) => setVid(e.target.value)} className="w-full appearance-none rounded-lg border border-stone-200 bg-white py-1 pl-2 pr-7 text-xs font-medium text-stone-600 outline-none focus:border-green-500">
            {vs.map((x) => <option key={x._id} value={x._id}>{x.label}{!x.available ? ' (out of stock)' : ''}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute bottom-1.5 right-2 h-3.5 w-3.5 text-stone-400" />
        </div>
      ) : (
      <p className="mt-1 pt-1 text-xs text-stone-500 sm:mt-auto">{v?.label}</p>
      )}
    </div>
  );
}

const GRID = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5';

export const ProductGrid = ({ items }) => (
  <div className={GRID}>{items.map((p) => <ProductCard key={p._id} p={p} />)}</div>
);

export const ProductSkeleton = ({ n = 10 }) => (
  <div className={GRID}>
    {Array.from({ length: n }, (_, i) => (
    <div key={i} className="animate-pulse rounded-2xl bg-white p-2 shadow-[0_2px_10px_rgba(0,0,0,0.06)] ring-1 ring-stone-100">
        <div className="aspect-square rounded-xl bg-stone-100" />
        <div className="mt-3 h-4 rounded bg-stone-100" />
        <div className="mt-2 h-4 w-1/2 rounded bg-stone-100" />
        <div className="mt-4 h-9 rounded-lg bg-stone-100" />
      </div>
    ))}
  </div>
);