'use client';
import { useEffect, useState } from 'react';
import { useApp } from '@/context/Providers';
import { get } from '@/lib/api';
import ProductCard from './ProductCard';
import { SectionHead } from './Sections';

export default function RecentlyBought() {
  const { user, location } = useApp();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!user) return undefined;
    let live = true;
    get('/me/recently-bought', location?.store ? { store: location.store } : {})
      .then((r) => { if (live) setItems(r || []); })
      .catch(() => {});
    return () => { live = false; };
  }, [user, location?.store]);

  if (!user || !items.length) return null;

  return (
    <section className="container-x pt-6 sm:pt-8">
      <SectionHead title="Recently bought" sub="Order again in one tap" href="/orders" />
      <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-2 sm:gap-4">
        {items.map((p) => (
          <div key={p._id} className="w-[calc(50%-6px)] min-w-[140px] shrink-0 snap-start sm:w-52">
            <ProductCard p={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
