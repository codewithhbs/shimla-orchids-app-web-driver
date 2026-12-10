// Client-side shop filters + sort over the products already loaded by usePaged.
// (Backend params for sort/price aren't known, so nothing unknown is sent to the API. If the API gets
// ?sort / ?minPrice / ?maxPrice later, pass them in usePaged params and drop applyFilters.)
import { useCallback, useEffect, useMemo, useState } from 'react';
import { offPercent } from '../lib/format';
import { bestOff, firstVariant, inStock } from '../lib/product';

// [key, label, short label]
export const SORTS = [
  ['relevance', 'Relevance', 'Sort'],
  ['price_asc', 'Price: Low to High', 'Price ↑'],
  ['price_desc', 'Price: High to Low', 'Price ↓'],
  ['discount', 'Discount: High to Low', 'Discount'],
  ['name', 'Name: A to Z', 'A–Z'],
];
// [key, label, minPaise, maxPaise)
export const PRICE_BANDS = [
  ['u100', 'Under ₹100', 0, 10000],
  ['100_250', '₹100 – ₹250', 10000, 25000],
  ['250_500', '₹250 – ₹500', 25000, 50000],
  ['500p', '₹500 & above', 50000, Infinity],
];
export const DISCOUNTS = [10, 20, 30, 50];
export const EMPTY_FILTERS = { sort: 'relevance', price: null, discount: 0, inStock: false };

export const countActive = (f) => (f.sort !== 'relevance' ? 1 : 0) + (f.price ? 1 : 0) + (f.discount ? 1 : 0) + (f.inStock ? 1 : 0);

export function applyFilters(items, f) {
  const band = PRICE_BANDS.find((b) => b[0] === f.price);
  let out = items.filter((p) => {
    const v = firstVariant(p);
    if (f.inStock && !inStock(p)) return false;
    if (band && !(v && v.price >= band[2] && v.price < band[3])) return false;
    if (f.discount && bestOff(p) < f.discount) return false;
    return true;
  });
  if (f.sort === 'price_asc') out = [...out].sort((a, b) => (firstVariant(a)?.price || 0) - (firstVariant(b)?.price || 0));
  else if (f.sort === 'price_desc') out = [...out].sort((a, b) => (firstVariant(b)?.price || 0) - (firstVariant(a)?.price || 0));
  else if (f.sort === 'discount') out = [...out].sort((a, b) => bestOff(b) - bestOff(a));
  else if (f.sort === 'name') out = [...out].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return out;
}

export function useProductFilters(list) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const active = countActive(filters);
  const items = useMemo(() => applyFilters(list.items, filters), [list.items, filters]);
  const reset = useCallback(() => setFilters(EMPTY_FILTERS), []);

  // Filters can hide most of what's loaded: keep pulling pages until there's something to show
  useEffect(() => {
    if (active && items.length < 8 && !list.done && !list.loadingMore && !list.isLoading) list.loadMore();
  }, [active, items.length, list.done, list.loadingMore, list.isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = useMemo(() => ({ ...list, items }), [list, items]);
  return { filters, setFilters, active, reset, items, list: view };
}
