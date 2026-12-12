'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Star, Truck, ShieldCheck, RotateCcw, ChevronRight, ChevronDown, Share2, Leaf, MapPin, Clock, Snowflake, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { useApp } from '@/context/Providers';
import { api } from '@/lib/api';
import { rupees, off, img, date, badgeColor } from '@/lib/format';
import { QtyButton } from '@/components/ProductCard';
import StoreProducts from '@/components/StoreProducts';

const SCROLL_X = 'flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export default function ProductView({ initial, related = [], relatedStore }) {
  const { location, count, cart } = useApp();
  const [p, setP] = useState(initial);
  const [vid, setVid] = useState(initial.variants?.find((v) => v.available)?._id || initial.variants?.[0]?._id);
  const [pic, setPic] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!location?.store) return;
    api(`/products/${initial.slug}`, { params: { store: location.store }, auth: false })
      .then((r) => {
        setP(r.data);
        setVid((cur) => (r.data.variants.some((v) => v._id === cur) ? cur : r.data.variants.find((v) => v.available)?._id || r.data.variants[0]?._id));
      })
      .catch((e) => console.error(e));
  }, [location?.store, initial.slug]);

  const v = p.variants?.find((x) => x._id === vid);
  const imgs = (p.images || []).map((x) => img(x)).filter(Boolean);
  const pct = v ? off(v.mrp, v.price) : 0;
  const count_ = p.ratingCount || p.reviews?.length || 0;
  const avg = p.ratingAvg || (p.reviews?.length ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length : 0);
  const sub = p.subCategory?.name ? p.subCategory : null;

  const highlights = [
    [MapPin, 'Origin', p.origin],
    [Clock, 'Shelf life', p.shelfLife],
    [Snowflake, 'Storage', p.storageTip],
  ].filter(([, , value]) => value);

  const details = [
    ...Object.entries(p.attributes || {}),
    ['SKU', p.sku],
    ['Type', p.isPerishable ? 'Perishable' : 'Non-perishable'],
  ].filter(([, value]) => value !== undefined && value !== null && value !== '');

  const perks = [
    [Truck, location?.freeDeliveryAbove ? `Free delivery above ${rupees(location.freeDeliveryAbove)}` : 'Fast delivery'],
    [ShieldCheck, 'Quality checked'],
    [RotateCcw, p.returnable ? 'Returnable' : 'Non-returnable'],
  ];

  const share = async () => {
    const data = { title: p.name, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(data.url);
        toast.success('Link copied');
      }
    } catch (e) {
      if (e.name !== 'AbortError') toast.error('Could not share');
    }
  };

  return (
    <div className="container-x py-4 sm:py-8">
      <nav aria-label="Breadcrumb" className={`mb-4 items-center gap-1 whitespace-nowrap text-xs text-stone-400 ${SCROLL_X}`}>
        <Link href="/">Home</Link>
        {[p.category, sub].filter(Boolean).map((c) => (
          <span key={c.slug} className="flex items-center gap-1">
            <ChevronRight className="h-3 w-3" />
            <Link href={`/products?category=${c.slug}`} className="hover:text-green-600">{c.name}</Link>
          </span>
        ))}
        <ChevronRight className="h-3 w-3 shrink-0" />
        <span className="text-stone-600">{p.name}</span>
      </nav>

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-10">
        {/* Gallery */}
        <div className="min-w-0 self-start lg:sticky lg:top-24">
          <div className="group relative aspect-square overflow-hidden rounded-3xl border border-stone-100 bg-stone-50">
            {imgs[pic] ? (
              <img src={imgs[pic]} alt={p.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
            ) : (
              <div className="flex h-full items-center justify-center text-9xl">🍎</div>
            )}
            {p.badge && !p.badges?.length && <span className="absolute left-3 top-3 rounded-lg bg-amber-300 px-2.5 py-1 text-xs font-extrabold text-amber-950">{p.badge}</span>}
            <button onClick={share} aria-label="Share" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white text-stone-600 shadow-md transition hover:text-green-600 active:scale-90">
              <Share2 className="h-5 w-5" />
            </button>
          </div>
          {imgs.length > 1 && (
            <div className={`mt-3 gap-2 ${SCROLL_X}`}>
              {imgs.map((x, i) => (
                <button key={x} onClick={() => setPic(i)} aria-label={`Image ${i + 1}`} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition sm:h-20 sm:w-20 ${i === pic ? 'border-green-600' : 'border-stone-100 opacity-70'}`}>
                  <img src={x} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="min-w-0 space-y-4">
          <div className="rounded-3xl border border-stone-100 p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              {p.badges?.map((b) => <span key={b} className={`rounded-md px-2 py-1 text-white ${badgeColor(b)}`}>{b}</span>)}
              {p.isOrganic && <span className="flex items-center gap-1 rounded-md bg-green-50 px-2 py-1 text-green-700"><Leaf className="h-3 w-3" /> Organic</span>}
              {p.isFeatured && <span className="flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 text-violet-700"><Zap className="h-3 w-3" /> Featured</span>}
              {avg > 0 && (
                <span className="flex items-center gap-1 rounded-md bg-stone-50 px-2 py-1 text-stone-600">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {avg.toFixed(1)}{count_ > 0 && ` (${count_})`}
                </span>
              )}
            </div>

            <h1 className="mt-2 text-2xl font-extrabold leading-tight text-stone-900 sm:text-3xl">{p.name}</h1>
            {p.shortDescription && <p className="mt-1 text-sm text-stone-500">{p.shortDescription}</p>}

            {p.variants?.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-sm font-bold text-stone-800">Select pack size</p>
                <div className={`gap-2 pt-2 sm:flex-wrap ${SCROLL_X}`}>
                  {p.variants.map((x) => {
                    const d = off(x.mrp, x.price);
                    return (
                      <button
                        key={x._id}
                        onClick={() => setVid(x._id)}
                        disabled={!x.available}
                        aria-pressed={vid === x._id}
                        className={`relative min-w-24 shrink-0 rounded-xl border-2 px-3 pb-2 pt-3 text-left transition active:scale-95 disabled:opacity-40 ${vid === x._id ? 'border-green-600 bg-green-50' : 'border-stone-200 hover:border-green-300'}`}
                      >
                        {d > 0 && <span className="absolute -top-2 left-2 rounded bg-blue-600 px-1.5 text-[10px] font-extrabold text-white">{d}% OFF</span>}
                        <span className="block text-sm font-bold text-stone-800">{x.label}</span>
                        <span className="block text-xs text-stone-500">{x.available ? rupees(x.price) : 'Sold out'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {v ? (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-green-600 px-2.5 py-1 text-2xl font-extrabold text-white">{rupees(v.price)}</span>
                {pct > 0 && (
                  <>
                    <span className="text-base text-stone-400 line-through">{rupees(v.mrp)}</span>
                    <span className="text-sm font-extrabold uppercase text-green-600">Save {rupees(v.mrp - v.price)}</span>
                  </>
                )}
              </div>
            ) : (
              <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Not available in your area right now.</p>
            )}
            <p className="mt-1 text-xs text-stone-400">
              Inclusive of all taxes{p.maxOrderQty > 0 && ` · Max ${p.maxOrderQty} per order`}
            </p>

            {v && (
              <div className="mt-5 hidden items-center gap-3 lg:flex">
                <div className="w-full max-w-xs">
                  <QtyButton key={v._id} variant={v} product={p} size="lg" full />
                </div>
                {count > 0 && <Link href="/cart" className="btn-outline h-12 px-6">Go to cart · {rupees(cart.subtotal)}</Link>}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-stone-600 sm:text-xs">
            {perks.map(([I, t]) => (
              <div key={t} className="rounded-2xl border border-stone-100 p-3">
                <I className="mx-auto mb-1.5 h-5 w-5 text-green-600" />
                {t}
              </div>
            ))}
          </div>

          {highlights.length > 0 && (
            <div className="rounded-3xl border border-stone-100 p-4 sm:p-6">
              <h2 className="mb-3 text-base font-bold text-stone-900">Highlights</h2>
              <div className="space-y-3">
                {highlights.map(([I, label, value]) => (
                  <div key={label} className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-green-50 text-green-600"><I className="h-4 w-4" /></span>
                    <div>
                      <p className="text-xs text-stone-400">{label}</p>
                      <p className="text-sm font-semibold text-stone-800">{value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(p.description || details.length > 0) && (
            <div className="rounded-3xl border border-stone-100 p-4 sm:p-6">
              <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-11 w-full items-center justify-between text-base font-bold text-stone-900">
                Product details
                <ChevronDown className={`h-5 w-5 text-green-600 transition duration-300 ${open ? 'rotate-180' : ''}`} />
              </button>
              <div className={`grid transition-all duration-300 ${open ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`}>
                <div className="overflow-hidden">
                  {p.description && <div className="prose-content pt-3 text-sm" dangerouslySetInnerHTML={{ __html: p.description }} />}
                  {details.length > 0 && (
                    <dl className="mt-3 divide-y divide-stone-100">
                      {details.map(([k, value]) => (
                        <div key={k} className="grid grid-cols-3 gap-2 py-2.5 text-sm">
                          <dt className="capitalize text-stone-500">{k}</dt>
                          <dd className="col-span-2 break-words font-medium">{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </div>
            </div>
          )}

          {p.tags?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {p.tags.map((t) => <Link key={t} href={`/products?q=${encodeURIComponent(t)}`} className="rounded-full bg-lime-100 px-3 py-1 text-xs font-medium text-green-800 hover:bg-lime-200">#{t}</Link>)}
            </div>
          )}
        </div>
      </div>

      {p.reviews?.length > 0 && (
        <section className="mt-10">
          <h2 className="h-section mb-4">Customer reviews</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {p.reviews.map((r) => (
              <div key={r._id} className="rounded-2xl border border-stone-100 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{r.user?.name || 'Customer'}</span>
                  <span className="text-xs text-stone-400">{date(r.createdAt)}</span>
                </div>
                <div className="mt-1 flex">
                  {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-4 w-4 ${n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-200'}`} />)}
                </div>
                {r.comment && <p className="mt-2 text-sm text-stone-600">{r.comment}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="h-section mb-4">You may also like</h2>
          <StoreProducts initial={related} initialStore={relatedStore} params={{ category: p.category?._id }} limit={6} rail />
        </section>
      )}

      {/* Mobile sticky add bar */}
      {v && (
        <div className="sticky bottom-0 z-40 mt-6 flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] lg:hidden">
          <div className="min-w-0">
            <p className="truncate text-xs text-stone-500">{v.label}</p>
            <p className="text-lg font-extrabold text-stone-900">{rupees(v.price)}</p>
            {count > 0 && <Link href="/cart" className="text-xs font-bold text-green-600">View cart · {rupees(cart.subtotal)}</Link>}
          </div>
          <div className="w-36 shrink-0">
            <QtyButton key={v._id} variant={v} product={p} size="lg" full />
          </div>
        </div>
      )}
    </div>
  );
}