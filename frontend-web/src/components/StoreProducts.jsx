'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/context/Providers';
import { api } from '@/lib/api';
import ProductCard, { ProductGrid, ProductSkeleton } from './ProductCard';

// Server renders default-store products (SEO);
// refetch when user selects another store
export default function StoreProducts({
  initial = [],
  initialStore,
  params = {},
  limit = 10,
  empty = null,
  rail,
}) {
  const { location } = useApp();
  const [items, setItems] = useState(initial);
  const [loading, setLoading] = useState(false);

  const store = location?.store;
  const key = JSON.stringify(params);

  useEffect(() => {
    if (!store || String(store) === String(initialStore)) {
      setItems(initial);
      return;
    }

    let live = true;
    setLoading(true);

    api('/products', {
      params: { ...params, store, limit },
      auth: false,
    })
      .then((r) => {
        if (live) setItems(r.data);
      })
      .catch(() => {})
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, key]);

  if (loading) {
    return <ProductSkeleton n={Math.min(limit, 10)} />;
  }

  if (!items.length) return empty;

  if (rail) {
    return (
      <div
        className="
          no-scrollbar
          flex gap-3 overflow-x-auto
          snap-x snap-mandatory scroll-smooth
          pb-2
          sm:grid sm:grid-cols-3
          sm:gap-4 sm:overflow-visible
          sm:pb-0
          lg:grid-cols-4
          xl:grid-cols-5
        "
      >
        {items.map((p) => (
          <div
            key={p._id}
            className="
              w-[calc(50%-6px)] min-w-[140px]
              shrink-0 snap-start
              sm:w-auto sm:min-w-0
            "
          >
            <ProductCard p={p} />
          </div>
        ))}
      </div>
    );
  }

  return <ProductGrid items={items} />;
}