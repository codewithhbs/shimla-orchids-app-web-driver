'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { img } from '@/lib/format';

function getBannerLink(b) {
  if (b.linkType === 'url' && b.btnUrl) return b.btnUrl;
  if (b.linkType === 'category' && b.category) {
    return `/products?category=${b.category.slug || b.category._id || b.category}`;
  }
  if (b.linkType === 'product' && b.product) {
    return `/products/${b.product.slug || b.product._id || b.product}`;
  }
  if (b.linkType === 'store' && b.store) {
    return `/stores/${b.store.slug || b.store._id || b.store}`;
  }
  if (b.category) return `/products?category=${b.category.slug || b.category._id || b.category}`;
  if (b.product) return `/products/${b.product.slug || b.product._id || b.product}`;
  if (b.store) return `/stores/${b.store.slug || b.store._id || b.store}`;
  return b.btnUrl || '/products';
}

export default function HeroSlider({ banners = [] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (banners.length <= 1 || paused) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 4500);
    return () => clearInterval(id);
  }, [banners.length, paused]);

  if (!banners.length) return null;

  const prev = () => setIndex((i) => (i - 1 + banners.length) % banners.length);
  const next = () => setIndex((i) => (i + 1) % banners.length);

  return (
    <div
      className="relative group/slider w-full overflow-hidden rounded-xl sm:rounded-2xl md:rounded-3xl border border-stone-100 bg-stone-50 shadow-sm"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {banners.map((b, i) => {
          const hasText = Boolean(b.badgeText || b.title || b.colorTitle || b.subtitle || b.btnText);
          const isImageOnly = b.isImageOnly || !hasText;
          const href = getBannerLink(b);

          return (
            <div
              key={b._id || i}
              className="relative min-w-full  overflow-hidden aspect-[3/1]"
              style={{ backgroundColor: b.bgColor || '#1B4332' }}
            >
              <Link href={href} className="block h-full w-full">
                <img
                  src={img(b.image)}
                  alt={b.altText || b.title || 'Promotional banner'}
                  className="h-full w-full object-cover object-center"
                />

                {!isImageOnly && (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-black/25 to-transparent" />
                    <div
                      className="absolute inset-0 flex max-w-[55%] flex-col justify-center px-4 sm:px-10 md:px-14"
                      style={{ color: b.textColor || '#FFFFFF' }}
                    >
                      {b.badgeText && (
                        <div className="mb-1 sm:mb-2">
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[8px] sm:text-xs font-bold uppercase tracking-wider backdrop-blur-sm"
                            style={{ color: b.accentColor || '#D8F3DC' }}
                          >
                            <Sparkles className="h-2.5 w-2.5" />
                            {b.badgeText}
                          </span>
                        </div>
                      )}
                      {(b.title || b.colorTitle) && (
                        <h2 className="text-xs sm:text-2xl md:text-3xl font-extrabold leading-tight tracking-tight">
                          {b.title}{' '}
                          {b.colorTitle && (
                            <span style={{ color: b.accentColor || '#D8F3DC' }}>
                              {b.colorTitle}
                            </span>
                          )}
                        </h2>
                      )}
                      {b.subtitle && (
                        <p className="mt-0.5 sm:mt-1 line-clamp-1 sm:line-clamp-2 text-[9px] sm:text-sm font-medium opacity-90">
                          {b.subtitle}
                        </p>
                      )}
                      {b.btnText && (
                        <div className="mt-1.5 sm:mt-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 sm:px-3.5 py-0.5 sm:py-1.5 text-[9px] sm:text-xs font-bold text-stone-900 shadow-sm">
                            {b.btnText}
                            <ArrowRight className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                          </span>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </Link>
            </div>
          );
        })}
      </div>

      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Previous slide"
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 flex h-6 w-6 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-white/90 text-stone-800 shadow-md backdrop-blur-sm opacity-0 transition group-hover/slider:opacity-100 hover:bg-white"
          >
            <ChevronLeft className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next slide"
            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 flex h-6 w-6 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-white/90 text-stone-800 shadow-md backdrop-blur-sm opacity-0 transition group-hover/slider:opacity-100 hover:bg-white"
          >
            <ChevronRight className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
          </button>

          <div className="absolute bottom-1.5 sm:bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/25 px-2 py-0.5 sm:px-2.5 sm:py-1 backdrop-blur-sm">
            {banners.map((b, i) => (
              <button
                key={b._id || i}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Go to slide ${i + 1}`}
                className={`h-1 sm:h-1.5 rounded-full transition-all ${
                  i === index ? 'w-4 sm:w-5 bg-white' : 'w-1 sm:w-1.5 bg-white/60 hover:bg-white'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}