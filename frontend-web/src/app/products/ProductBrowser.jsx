'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search, LayoutGrid, MapPin, ChevronRight, SlidersHorizontal, X, Flame, Leaf, Star, PackageCheck, BadgePercent, IndianRupee, ArrowUpDown, ShoppingBag, Truck, PartyPopper, Sparkles } from 'lucide-react';
import { useApp } from '@/context/Providers';
import { api } from '@/lib/api';
import { img, off, rupees } from '@/lib/format';
import ProductCard, { ProductGrid, ProductSkeleton } from '@/components/ProductCard';
import { Slider } from '@/components/Sections';
import { Empty, Spinner } from '@/components/ui';

const LIMIT = 24;
const NO_FILTERS = { price: 0, discount: 0, stock: false, organic: false, featured: false, rated: false, tags: [] };
const SORTS = [
  ['', 'Recommended'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['discount', 'Biggest discount'],
  ['rating', 'Top rated'],
];
const PRICES = [50, 100, 200, 500];
const DISCOUNTS = [10, 20, 30];

// Same variant the product card shows by default
const mainVariant = (p) => p.variants?.find((v) => v.available) || p.variants?.[0];
const priceOf = (p) => mainVariant(p)?.price ?? Infinity;
const discountOf = (p) => {
  const v = mainVariant(p);
  return v ? off(v.mrp, v.price) : 0;
};

const applyFilters = (items, f, sort) => {
  const list = items.filter(
    (p) =>
      (!f.price || priceOf(p) <= f.price) &&
      (!f.discount || discountOf(p) >= f.discount) &&
      (!f.stock || p.variants?.some((v) => v.available)) &&
      (!f.organic || p.isOrganic) &&
      (!f.featured || p.isFeatured) &&
      (!f.rated || p.ratingAvg >= 4) &&
      (!f.tags.length || f.tags.some((t) => p.tags?.includes(t)))
  );
  const by = {
    price_asc: (a, b) => priceOf(a) - priceOf(b),
    price_desc: (a, b) => priceOf(b) - priceOf(a),
    discount: (a, b) => discountOf(b) - discountOf(a),
    rating: (a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0),
  }[sort];
  return by ? [...list].sort(by) : list;
};

// Categories arrive as a flat tree ordered by parent, with `depth`
const splitTree = (categories, current) => {
  const top = categories.filter((c) => c.depth === 0);
  const at = categories.findIndex((c) => c._id === current?._id);
  if (at < 0) return { top, parent: null, subs: [] };

  let start = at;
  while (start > 0 && categories[start].depth > 0) start -= 1;
  const subs = [];
  for (let i = start + 1; i < categories.length && categories[i].depth > 0; i += 1) subs.push(categories[i]);
  return { top, parent: categories[start], subs };
};

const chip = (on) =>
  `flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition active:scale-95 sm:text-sm ${on ? 'bg-green-600 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`;

function RailItem({ href, active, label, image, icon: I }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`relative flex flex-col items-center gap-1 px-1 py-2.5 transition lg:flex-row lg:gap-3 lg:px-3 lg:py-2 ${active ? 'bg-green-50' : 'hover:bg-stone-50'}`}
    >
      <span className={`absolute inset-y-2 left-0 w-1 rounded-r-full bg-green-600 transition-transform duration-300 ${active ? 'scale-y-100' : 'scale-y-0'}`} />
      <span className={`grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-stone-50 transition duration-300 lg:h-11 lg:w-11 lg:rounded-xl ${active ? 'scale-110 bg-white' : ''}`}>
        {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : I ? <I className="h-5 w-5 text-green-600" /> : <span className="text-xl">🥬</span>}
      </span>
      <span className={`line-clamp-2 text-center text-[11px] leading-tight lg:text-left lg:text-sm ${active ? 'font-extrabold text-stone-900' : 'font-medium text-stone-600'}`}>{label}</span>
    </Link>
  );
}

function OfferSlider({ banners, categories }) {
  const href = (b) => {
    const id = b.category?._id || b.category;
    const slug = categories.find((c) => c._id === id)?.slug;
    return slug ? `/products?category=${slug}` : '/products';
  };
  return (
    <div className="mb-4">
      <Slider label="Offers" interval={3500} dots className="flex gap-3">
        {banners.map((b) => (
          <Link key={b._id} href={href(b)} className="aspect-[5/2] w-full shrink-0 snap-start overflow-hidden rounded-2xl bg-green-50 md:w-[calc(50%-0.375rem)]">
            <img src={img(b.image)} alt={b.title || 'Offer'} draggable={false} className="h-full w-full object-cover" />
          </Link>
        ))}
      </Slider>
    </div>
  );
}

function FilterSheet({ open, onClose, filters, set, sort, setSort, tags, has, count, busy, reset }) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const Group = ({ title, children }) => (
    <div className="border-b border-stone-100 py-4">
      <p className="mb-2 text-sm font-extrabold text-stone-900">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
  const toggleTag = (t) => set('tags', filters.tags.includes(t) ? filters.tags.filter((x) => x !== t) : [...filters.tags, t]);

  // Called as a function so the sheet does not remount on every change
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Filters" className="flex max-h-[85dvh] w-full flex-col rounded-t-3xl bg-white sm:max-w-lg sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3">
          <h2 className="text-lg font-extrabold">Filters & sort</h2>
          <button aria-label="Close" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full hover:bg-stone-100"><X className="h-5 w-5" /></button>
        </div>

        <div className="overflow-y-auto px-5">
          {Group({ title: 'Sort by', children: SORTS.map(([key, label]) => <button key={key} onClick={() => setSort(key)} className={chip(sort === key)}>{label}</button>) })}
          {Group({ title: 'Price', children: PRICES.map((n) => <button key={n} onClick={() => set('price', filters.price === n ? 0 : n)} className={chip(filters.price === n)}>Under {rupees(n)}</button>) })}
          {Group({ title: 'Discount', children: DISCOUNTS.map((n) => <button key={n} onClick={() => set('discount', filters.discount === n ? 0 : n)} className={chip(filters.discount === n)}>{n}% or more</button>) })}
          {Group({
            title: 'Preferences',
            children: [
              ['stock', 'In stock only', true],
              ['organic', 'Organic', has.organic],
              ['featured', 'Featured', has.featured],
              ['rated', 'Rated 4★ & above', has.rated],
            ].filter(([key, , show]) => show || filters[key]).map(([key, label]) => (
              <button key={key} onClick={() => set(key, !filters[key])} className={chip(filters[key])}>{label}</button>
            )),
          })}
          {tags.length > 0 && Group({ title: 'Tags', children: tags.map((t) => <button key={t} onClick={() => toggleTag(t)} className={`${chip(filters.tags.includes(t))} capitalize`}>{t}</button>) })}
        </div>

        <div className="flex gap-3 border-t border-stone-100 p-4">
          <button onClick={reset} className="h-12 flex-1 rounded-xl border border-stone-200 text-sm font-bold text-stone-700 hover:bg-stone-50">Clear all</button>
          <button onClick={onClose} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-green-600 text-sm font-bold text-white hover:bg-green-500">
            {busy ? <><Spinner className="h-4 w-4" /> Checking</> : `Show ${count} items`}
          </button>
        </div>
      </div>
    </div>
  );
}

function CartBar({ count, subtotal, freeAbove }) {
  if (!count) return null;
  const left = freeAbove ? Math.max(0, freeAbove - subtotal) : 0;
  return (
    <div className="sticky bottom-[88px] z-40 mx-auto mt-4 lg:bottom-3 max-w-md overflow-hidden rounded-2xl bg-green-600 text-white shadow-xl shadow-green-600/30">
      {freeAbove > 0 && (
        <div className="bg-green-50 px-4 py-1.5 text-stone-700">
          <p className="flex items-center gap-1.5 text-xs font-bold">
            {left > 0 ? <><Truck className="h-4 w-4 text-green-600" /> Add {rupees(left)} more for free delivery</> : <><PartyPopper className="h-4 w-4 text-amber-500" /> Free delivery unlocked!</>}
          </p>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-green-500 transition-all duration-700" style={{ width: `${Math.min(100, (subtotal / freeAbove) * 100)}%` }} />
          </div>
        </div>
      )}
      <Link href="/cart" className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
        <span className="flex items-center gap-2 text-sm font-bold"><ShoppingBag className="h-5 w-5" /> {count} {count === 1 ? 'item' : 'items'} · {rupees(subtotal)}</span>
        <span className="flex items-center text-sm font-extrabold">View cart <ChevronRight className="h-4 w-4" /></span>
      </Link>
    </div>
  );
}

export default function ProductBrowser({ categories = [], current, q, initial, total: initialTotal, initialStore }) {
  const { location, cart, count } = useApp();
  const [items, setItems] = useState(initial);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [end, setEnd] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState('');
  const [sheet, setSheet] = useState(false);
  const [banners, setBanners] = useState([]);
  const page = useRef(1);
  const seq = useRef(0);
  const busy = useRef(false);
  const sentinel = useRef(null);

  const store = location?.store && String(location.store) !== String(initialStore) ? location.store : undefined;
  const params = { ...(current && { category: current._id }), ...(q && { q }), ...(store && { store }) };

  useEffect(() => {
    api('/home', { auth: false })
      .then((r) => setBanners(r?.data?.banners || []))
      .catch((e) => console.error(e));
  }, []);

  useEffect(() => {
    setFilters(NO_FILTERS);
    setSort('');
  }, [current?._id, q]);

  useEffect(() => {
    const id = ++seq.current;
    page.current = 1;
    busy.current = false;
    setMore(false);
    setFailed(false);
    setEnd(false);
    if (!store) {
      setItems(initial);
      setTotal(initialTotal);
      setLoading(false);
      return;
    }
    setLoading(true);
    api('/products', { params: { ...params, limit: LIMIT }, auth: false })
      .then((r) => {
        if (id !== seq.current) return;
        setItems(r.data);
        setTotal(r.meta.total);
      })
      .catch((e) => {
        if (id !== seq.current) return;
        console.error(e);
        setItems([]);
        setTotal(0);
      })
      .finally(() => id === seq.current && setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, current?._id, q, initial]);

  const loadMore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const id = seq.current;
    setMore(true);
    setFailed(false);
    try {
      const r = await api('/products', { params: { ...params, limit: LIMIT, page: page.current + 1 }, auth: false });
      if (id !== seq.current) return;
      page.current += 1;
      setItems((x) => [...x, ...r.data.filter((p) => !x.some((y) => y._id === p._id))]);
      setTotal(r.meta.total);
      if (!r.data.length) setEnd(true);
    } catch (e) {
      console.error(e);
      if (id === seq.current) setFailed(true);
    } finally {
      if (id === seq.current) {
        busy.current = false;
        setMore(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, current?._id, q]);

  const activeCount = [filters.price, filters.discount, filters.stock, filters.organic, filters.featured, filters.rated].filter(Boolean).length + filters.tags.length;
  const refining = activeCount > 0 || !!sort;
  const hasMore = !end && items.length < total;
  const gathering = refining && hasMore && !failed;

  // Filters and sort run on the full list, so fetch remaining pages first
  useEffect(() => {
    if (gathering && !loading && !more) loadMore();
  }, [gathering, loading, more, loadMore, items.length]);

  // Infinite scroll
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading || failed || refining) return undefined;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && loadMore(), { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, failed, refining, loadMore, items.length]);

  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const reset = () => {
    setFilters(NO_FILTERS);
    setSort('');
  };
  const closeSheet = useCallback(() => setSheet(false), []);

  const visible = applyFilters(items, filters, sort);
  const tags = [...new Set([...items.flatMap((p) => p.tags || []), ...filters.tags])].slice(0, 12);
  const has = {
    organic: items.some((p) => p.isOrganic),
    featured: items.some((p) => p.isFeatured),
    rated: items.some((p) => p.ratingAvg >= 4),
  };
  const deals = items.filter((p) => discountOf(p) > 0 && p.variants?.some((v) => v.available)).sort((a, b) => discountOf(b) - discountOf(a)).slice(0, 10);

  const promos = banners.filter((b) => b.placement === 'promo_strip');

  const { top, parent, subs } = splitTree(categories, current);

  const quick = [
    ['Deals', BadgePercent, filters.discount === 10, () => set('discount', filters.discount === 10 ? 0 : 10), true],
    ['Under ₹100', IndianRupee, filters.price === 100, () => set('price', filters.price === 100 ? 0 : 100), true],
    ['In stock', PackageCheck, filters.stock, () => set('stock', !filters.stock), true],
    ['Organic', Leaf, filters.organic, () => set('organic', !filters.organic), has.organic || filters.organic],
    ['Featured', Sparkles, filters.featured, () => set('featured', !filters.featured), has.featured || filters.featured],
    ['4★ & up', Star, filters.rated, () => set('rated', !filters.rated), has.rated || filters.rated],
  ].filter((x) => x[4]);

  return (
    <div className="container-x py-3 sm:py-6">
      <nav aria-label="Breadcrumb" className="mb-2 hidden items-center gap-1 text-xs text-stone-400 sm:flex">
        <Link href="/" className="hover:text-green-600">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/products" className="hover:text-green-600">Shop</Link>
        {current && (
          <>
            <ChevronRight className="h-3 w-3" />
            <span className="text-stone-600">{current.name}</span>
          </>
        )}
      </nav>

      {!q && promos.length > 0 && <OfferSlider banners={promos} categories={categories} />}

      <div className="mb-3">
        <h1 className="text-lg font-extrabold text-stone-900 sm:text-2xl">{q ? <>Results for “{q}”</> : current?.name || 'All products'}</h1>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
          {!loading && !gathering && <span>{refining ? visible.length : total} item{(refining ? visible.length : total) === 1 ? '' : 's'}</span>}
          {location?.label && !location.skipped && (
            <span className="flex items-center gap-1"><MapPin className="h-3 w-3 text-green-600" /> {location.label}</span>
          )}
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
        {/* Category rail (desktop only) */}
        <aside className="hidden lg:block">
          <nav aria-label="Categories" className="no-scrollbar sticky top-32 max-h-[calc(100dvh-9rem)] overflow-y-auto rounded-2xl border border-stone-100 bg-white py-1">
            <RailItem href="/products" active={!current && !q} label="All" icon={LayoutGrid} />
            {top.map((c) => (
              <RailItem key={c._id} href={`/products?category=${c.slug}`} active={parent?._id === c._id} label={c.name} image={img(c.image)} />
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          {/* Mobile: top categories as chips */}
          <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto lg:hidden">
            <Link href="/products" className={chip(!current && !q)}>All</Link>
            {top.map((c) => (
              <Link key={c._id} href={`/products?category=${c.slug}`} className={chip(parent?._id === c._id)}>{c.name}</Link>
            ))}
          </div>

          {subs.length > 0 && (
            <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto">
              <Link href={`/products?category=${parent.slug}`} className={chip(current._id === parent._id)}>All</Link>
              {subs.map((c) => (
                <Link key={c._id} href={`/products?category=${c.slug}`} className={chip(current._id === c._id)}>{c.name}</Link>
              ))}
            </div>
          )}

          {/* Filter bar */}
          <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto py-1">
            <button onClick={() => setSheet(true)} className={chip(activeCount > 0)}>
              <SlidersHorizontal className="h-4 w-4" /> Filters{activeCount > 0 && ` (${activeCount})`}
            </button>
            <label className={`${chip(!!sort)} relative`}>
              <ArrowUpDown className="h-4 w-4" />
              {SORTS.find(([key]) => key === sort)?.[1] === 'Recommended' ? 'Sort' : SORTS.find(([key]) => key === sort)?.[1]}
              <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)} className="absolute inset-0 w-full cursor-pointer text-stone-900 opacity-0">
                {SORTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            {quick.map(([label, I, on, toggle]) => (
              <button key={label} onClick={toggle} aria-pressed={on} className={chip(on)}>
                <I className="h-4 w-4" /> {label}
              </button>
            ))}
            {refining && (
              <button onClick={reset} className="flex min-h-10 shrink-0 items-center gap-1 px-2 text-xs font-bold text-red-500">
                <X className="h-4 w-4" /> Clear
              </button>
            )}
          </div>

          {loading || gathering ? (
            <ProductSkeleton n={12} />
          ) : (
            <>
              {failed && refining && (
                <button onClick={loadMore} className="mb-3 w-full rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
                  Some products did not load. Tap to retry
                </button>
              )}

              {!refining && !q && deals.length >= 4 && (
                <section className="mb-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-100 p-3">
                  <h2 className="mb-2 flex items-center gap-1.5 text-base font-extrabold text-stone-900">
                    <Flame className="h-5 w-5 animate-pulse fill-orange-400 text-orange-500 motion-reduce:animate-none" /> Hot deals
                  </h2>
                  <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto">
                    {deals.map((p) => (
                      <div key={p._id} className="w-36 shrink-0 snap-start rounded-2xl bg-white p-2 sm:w-44">
                        <ProductCard p={p} />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {visible.length ? (
                <ProductGrid items={visible} />
              ) : (
                <Empty icon={Search} title="No products found" text={refining ? 'Try removing some filters.' : q ? 'Try a different search word.' : 'Nothing available in this category for your area right now.'}>
                  {refining ? (
                    <button onClick={reset} className="h-11 rounded-xl bg-green-600 px-6 text-sm font-bold text-white hover:bg-green-500">Clear filters</button>
                  ) : (
                    <Link href="/products" className="flex h-11 items-center rounded-xl bg-green-600 px-6 text-sm font-bold text-white hover:bg-green-500">Browse all products</Link>
                  )}
                </Empty>
              )}

              {hasMore && !refining && (
                <div ref={sentinel} className="flex min-h-20 items-center justify-center">
                  {more ? (
                    <Spinner className="h-6 w-6" />
                  ) : (
                    <button onClick={loadMore} className="h-11 rounded-xl border border-stone-200 px-8 text-sm font-bold text-green-600 hover:bg-stone-50">
                      {failed ? 'Could not load. Retry' : 'Load more'}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <CartBar count={count} subtotal={cart?.subtotal || 0} freeAbove={location?.freeDeliveryAbove} />

      <FilterSheet
        open={sheet}
        onClose={closeSheet}
        filters={filters}
        set={set}
        sort={sort}
        setSort={setSort}
        tags={tags}
        has={has}
        count={visible.length}
        busy={loading || gathering}
        reset={reset}
      />
    </div>
  );
}