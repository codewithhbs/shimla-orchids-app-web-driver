'use client';
import { Children, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Star, Quote, ChevronLeft, ChevronRight } from 'lucide-react';
import { Icon } from './ui';
import { img } from '@/lib/format';

// Auto slider: swipe on touch, drag with mouse, pauses while user interacts
export function Slider({ children, interval = 3500, className = '', arrows = true, dots = false, label }) {
  const track = useRef(null);
  const paused = useRef(false);
  const dragged = useRef(false);
  const [stops, setStops] = useState([0]);
  const [active, setActive] = useState(0);
  const total = Children.count(children);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el?.children.length) return;
    const max = el.scrollWidth - el.clientWidth;
    const first = el.children[0].offsetLeft;
    const next = [...new Set([...el.children].map((c) => Math.max(0, Math.min(c.offsetLeft - first, max))))];
    setStops(next);
  }, []);

  const nearest = useCallback(() => {
    const x = track.current?.scrollLeft || 0;
    return stops.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(stops[best] - x) ? i : best), 0);
  }, [stops]);

  const go = useCallback(
    (i) => track.current?.scrollTo({ left: stops[(i + stops.length) % stops.length], behavior: 'smooth' }),
    [stops]
  );

  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (track.current) ro.observe(track.current);
    return () => ro.disconnect();
  }, [measure, total]);

  useEffect(() => {
    if (!interval || stops.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      if (!paused.current && !document.hidden) go(nearest() + 1);
    }, interval);
    return () => clearInterval(t);
  }, [interval, stops, go, nearest]);

  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    const el = track.current;
    const startX = e.clientX;
    const startLeft = el.scrollLeft;
    dragged.current = false;

    const move = (ev) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 5 && !dragged.current) {
        dragged.current = true;
        el.style.scrollSnapType = 'none';
        el.style.cursor = 'grabbing';
      }
      if (dragged.current) el.scrollLeft = startLeft - dx;
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      el.style.scrollSnapType = '';
      el.style.cursor = '';
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  const hold = () => { paused.current = true; };
  const release = () => { paused.current = false; };
  const movable = stops.length > 1;
  const arrow = 'absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-stone-100 bg-white text-stone-700 opacity-0 shadow-lg transition hover:text-green-600 focus-visible:opacity-100 group-hover/slider:opacity-100 sm:grid';

  return (
    <div
      className="group/slider relative min-w-0"
      onMouseEnter={hold}
      onMouseLeave={release}
      onTouchStart={hold}
      onTouchEnd={release}
      onTouchCancel={release}
      onFocus={hold}
      onBlur={release}
    >
      <div
        ref={track}
        role="region"
        aria-label={label}
        onMouseDown={onMouseDown}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (!dragged.current) return;
          e.preventDefault();
          e.stopPropagation();
          dragged.current = false;
        }}
        onScroll={() => setActive(nearest())}
        className={`no-scrollbar relative snap-x snap-mandatory select-none overflow-x-auto ${movable ? 'cursor-grab' : ''} ${className}`}
      >
        {children}
      </div>

      {arrows && movable && (
        <>
          <button type="button" aria-label="Previous" onClick={() => go(nearest() - 1)} className={`${arrow} left-1`}>
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Next" onClick={() => go(nearest() + 1)} className={`${arrow} right-1`}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      {dots && movable && (
        <div className="mt-2 flex justify-center gap-1.5">
          {stops.map((s, i) => (
            <button
              key={s}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              onClick={() => go(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-5 bg-green-600' : 'w-1.5 bg-stone-300'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}


export function Stats({ stats = [], dark }) {
  if (!stats.length) return null;

  const gridCols = {
    1: 'lg:grid-cols-1',
    2: 'lg:grid-cols-2',
    3: 'lg:grid-cols-3',
    4: 'lg:grid-cols-4',
  };

  return (
    <section className="relative w-full py-3 sm:py-6">
      <div
        className={`grid w-full grid-cols-2 gap-3 sm:gap-4 ${
          gridCols[Math.min(stats.length, 4)] || 'lg:grid-cols-4'
        }`}
      >
        {stats.map((s, i) => (
          <div
            key={i}
            className={`group relative flex min-w-0 flex-col items-start gap-3 overflow-hidden rounded-2xl p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-5 ${
              dark
                ? 'border border-white/10 bg-white/[0.09] text-white hover:bg-white/[0.14]'
                : 'border border-stone-100 bg-white text-stone-900 shadow-sm hover:border-green-200 hover:shadow-lg sm:hover:-translate-y-1'
            }`}
          >
            {/* Icon */}
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-14 sm:w-14 sm:rounded-2xl ${
                dark
                  ? 'bg-white/10 text-lime-300 group-hover:bg-lime-400 group-hover:text-green-950'
                  : 'bg-green-50 text-green-700 group-hover:bg-green-700 group-hover:text-white'
              }`}
            >
              <Icon
                name={s.icon}
                className="h-5 w-5 sm:h-6 sm:w-6"
              />
            </div>

            {/* Stat Content */}
            <div className="relative z-10 min-w-0 w-full">
              <p
                className={`text-xl font-extrabold leading-tight tracking-tight sm:text-2xl lg:text-3xl ${
                  dark ? 'text-white' : 'text-stone-900'
                }`}
              >
                {s.value}
              </p>

              <p
                className={`mt-1 text-xs font-medium leading-4 sm:text-sm ${
                  dark ? 'text-white/65' : 'text-stone-500'
                }`}
              >
                {s.label}
              </p>
            </div>

            {/* Decorative accent */}
            <div
              className={`pointer-events-none absolute -bottom-5 -right-5 h-16 w-16 rounded-full blur-2xl transition-opacity ${
                dark
                  ? 'bg-lime-400/10 opacity-50 group-hover:opacity-100'
                  : 'bg-green-400/10 opacity-0 group-hover:opacity-100'
              }`}
            />
          </div>
        ))}
      </div>
    </section>
  );
}


const TINTS = [
  'bg-green-50 text-green-600',
  'bg-amber-50 text-amber-600',
  'bg-sky-50 text-sky-600',
  'bg-rose-50 text-rose-500',
];

export function Features({ items = [] }) {
  if (!items.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
      {items.map((f, i) => (
        <div key={i} className="group rounded-2xl border border-stone-100 bg-white p-4 transition duration-300 hover:-translate-y-1 hover:shadow-lg sm:p-5">
          <span className={`flex h-11 w-11 items-center justify-center rounded-xl transition group-hover:scale-110 ${TINTS[i % TINTS.length]}`}><Icon name={f.icon} /></span>
          <h3 className="mt-3 text-sm font-bold text-stone-900 sm:text-base">{f.title}</h3>
          <p className="mt-1 text-xs leading-5 text-stone-500 sm:text-sm">{f.text}</p>
        </div>
      ))}
    </div>
  );
}

export function Testimonials({ items = [] }) {
  if (!items.length) return null;
  return (
    <Slider label="Customer reviews" interval={4500} dots className="-mx-4 flex scroll-px-4 gap-3 px-4 sm:mx-0 sm:scroll-px-0 sm:px-0">
      {items.map((t, i) => (
        <figure key={i} className="flex w-[85%] shrink-0 snap-start flex-col rounded-2xl border border-stone-100 bg-white p-5 sm:w-[calc(50%-0.375rem)] lg:w-[calc(33.333%-0.5rem)]">
          <Quote className="h-6 w-6 text-green-300" />
          <blockquote className="mt-2 text-sm leading-6 text-stone-700">{t.text}</blockquote>
          <figcaption className="mt-auto flex items-center gap-3 pt-4">
            {img(t.avatar) ? (
              <img src={img(t.avatar)} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50 font-bold text-green-700">{t.name?.[0]}</span>
            )}
            <span>
              <span className="block text-sm font-semibold">{t.name}</span>
              <span className="flex">
                {Array.from({ length: 5 }, (_, n) => <Star key={n} className={`h-3.5 w-3.5 ${n < (t.rating || 5) ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />)}
              </span>
            </span>
          </figcaption>
        </figure>
      ))}
    </Slider>
  );
}

export function SectionHead({ title, sub, href, cta = 'View all' }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 sm:mb-4">
      <div className="min-w-0">
        <h2 className="text-lg font-extrabold tracking-tight text-stone-900 sm:text-2xl">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-stone-500 sm:text-sm">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="group flex shrink-0 items-center gap-0.5 text-sm font-bold text-green-600">
          {cta} <ChevronRight className="h-4 w-4 transition group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

export function CategoryGrid({ categories = [] }) {
  if (!categories.length) return null;
  const rows = categories.length > 8 ? 'grid-rows-2' : 'grid-rows-1';
  return (
    <Slider label="Categories" interval={3500} className={`-mx-4 grid scroll-px-4 grid-flow-col auto-cols-[5.25rem] gap-x-3 gap-y-4 px-4 sm:mx-0 sm:scroll-px-0 sm:auto-cols-[7.5rem] sm:px-0 ${rows}`}>
      {categories.map((c) => (
        <Link key={c._id} href={`/products?category=${c.slug}`} className="group flex snap-start flex-col items-center gap-1.5">
          <span className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl bg-green-50">
            {img(c.image) ? <img src={img(c.image)} alt={c.name} className="h-full w-full object-cover transition duration-300 group-hover:scale-110" /> : <span className="text-3xl">🥬</span>}
          </span>
          <span className="line-clamp-2 text-center text-xs font-semibold leading-4 text-stone-700 sm:text-sm">{c.name}</span>
        </Link>
      ))}
    </Slider>
  );
}

export function Banners({ banners = [] }) {
  if (!banners.length) return null;
  const href = (b) => (b.category ? `/products?categoryId=${b.category}` : '/products');
  return (
    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {banners.map((b) => (
        <Link key={b._id} href={href(b)} className="relative aspect-[5/2] w-[88%] shrink-0 snap-start overflow-hidden rounded-3xl bg-brand-50 sm:w-[calc(50%-0.5rem)]">
          <img src={img(b.image)} alt={b.title || ''} className="h-full w-full object-cover" />
        </Link>
      ))}
    </div>
  );
}