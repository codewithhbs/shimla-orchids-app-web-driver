import { useEffect, useRef, useState } from 'react';
import { get } from '../api/client';
import { newSessionToken } from '../lib/location';

// Debounced Places autocomplete through the backend (keeps the server key private, caches results).
export function usePlaceSearch(query, near) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const token = useRef(newSessionToken());
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults([]); return undefined; }
    setLoading(true);
    let live = true;
    const t = setTimeout(async () => {
      try {
        const { data } = await get('/maps/autocomplete', { q, sessionToken: token.current, ...(near?.lat && { lat: near.lat, lng: near.lng }) });
        if (live) setResults(data || []);
      } catch { if (live) setResults([]); } finally { if (live) setLoading(false); }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [query, near?.lat, near?.lng]);
  const details = async (placeId) => {
    const { data } = await get(`/maps/place/${placeId}`, { sessionToken: token.current });
    token.current = newSessionToken(); // a selection ends the billing session
    return data;
  };
  return { results, loading, details };
}
