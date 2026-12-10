import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { get, errMsg } from '../api/client.js';

// const { data, meta, loading, reload } = useFetch('/path', params)
export function useFetch(url, params) {
  const [state, setState] = useState({ data: null, meta: null, loading: true, error: null });
  const key = JSON.stringify(params || {});
  const alive = useRef(true);

  const reload = useCallback(async () => {
    if (!url) return;
    setState((s) => ({ ...s, loading: true }));
    try {
      const res = await get(url, JSON.parse(key));
      if (alive.current) setState({ data: res.data, meta: res.meta, loading: false, error: null });
    } catch (e) {
      if (alive.current) setState((s) => ({ ...s, loading: false, error: errMsg(e) }));
      toast.error(errMsg(e));
    }
  }, [url, key]);

  useEffect(() => { alive.current = true; reload(); return () => { alive.current = false; }; }, [reload]);
  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}

export function useDebounce(value, ms = 400) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
