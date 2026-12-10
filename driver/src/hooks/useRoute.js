// Road route from the rider to the current target (store or customer). Re-fetched only when the rider
// moved > 150 m or every 45 s, to keep Google Routes cost down.
import { useEffect, useRef, useState } from 'react';
import { get } from '../api/client';
import { distance } from '../lib/geo';

export function useRoute(from, to) {
  const [route, setRoute] = useState(null);
  const last = useRef({ at: 0, from: null, key: '' });
  const key = to ? `${to.lat},${to.lng}` : '';

  useEffect(() => {
    if (!from || !to) return;
    const l = last.current;
    if (l.key === key && l.from && Date.now() - l.at < 45000 && distance(l.from, from) < 150) return;
    last.current = { at: Date.now(), from, key };
    get('/maps/distance', { fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng, polyline: 'true' })
      .then((r) => setRoute(r.data)).catch(() => {});
  }, [from?.lat, from?.lng, key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setRoute(null); }, [key]);
  return route;
}
