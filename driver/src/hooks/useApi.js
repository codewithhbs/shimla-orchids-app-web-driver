import useSWR from 'swr';
import useSWRInfinite from 'swr/infinite';
import { fetcher } from '../api/client';

// `useApi('/orders', { status })` → { data, meta, error, isLoading, mutate, refreshing, refresh }
export function useApi(path, params, opts) {
  const key = path ? (params ? [path, params] : path) : null;
  const r = useSWR(key, fetcher, opts);
  return {
    data: r.data?.data, meta: r.data?.meta, error: r.error, isLoading: r.isLoading && !r.data,
    mutate: r.mutate, refreshing: r.isValidating && Boolean(r.data), refresh: () => r.mutate(),
  };
}

// Paginated list (page/limit) for FlashList infinite scroll.
// `pick` extracts the array when the payload isn't a plain list (e.g. wallet → d.transactions).
const same = (d) => d;
export function usePaged(path, params = {}, limit = 20, pick = same) {
  const rows = (p) => pick(p?.data) || [];
  const getKey = (i, prev) => {
    if (!path) return null;
    if (prev && rows(prev).length < limit) return null;
    return [path, { ...params, page: i + 1, limit }];
  };
  const r = useSWRInfinite(getKey, fetcher, { revalidateFirstPage: true });
  const items = (r.data || []).flatMap(rows);
  const last = r.data?.[r.data.length - 1];
  const done = Boolean(last && rows(last).length < limit);
  return {
    items, error: r.error, isLoading: r.isLoading && !r.data, done,
    loadingMore: r.isValidating && r.size > (r.data?.length || 0),
    loadMore: () => { if (!done && !r.isValidating) r.setSize(r.size + 1); },
    refresh: () => r.mutate(), refreshing: r.isValidating && !r.isLoading && r.size === 1, mutate: r.mutate,
  };
}
