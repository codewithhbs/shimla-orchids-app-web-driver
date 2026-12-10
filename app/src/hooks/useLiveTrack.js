import { useEffect, useRef, useState } from 'react';
import { useApi } from './useApi';
import { get } from '../api/client';
import { getSocket } from '../lib/socket';
import { distance as dist } from '../lib/geo';

// Order tracking state: REST snapshot + live driver location over Socket.IO (room `order:<id>`).
// Route/ETA is re-fetched at most every 45 s or when the driver moved > 150 m, to limit Routes API cost.

export function useLiveTrack(id, { withRoute = false } = {}) {
  const track = useApi(id ? `/orders/${id}/track` : null, undefined, { refreshInterval: 30000 });
  const order = useApi(id ? `/orders/${id}` : null);
  const [driver, setDriver] = useState(null);
  const [route, setRoute] = useState(null);
  const lastRoute = useRef({ at: 0, from: null });

  const dest = order.data?.order?.addressSnapshot?.location?.coordinates;
  const to = dest ? { lat: dest[1], lng: dest[0] } : null;
  const loc = driver || track.data?.location;

  useEffect(() => {
    if (!id) return undefined;
    const s = getSocket();
    const join = () => s.emit('order:join', id);
    join();
    s.on('connect', join); // rejoin after reconnects
    const onLoc = (p) => { if (String(p.orderId) === String(id)) setDriver({ lat: p.lat, lng: p.lng, heading: p.heading ?? null, at: p.at || Date.now() }); };
    s.on('driver:location', onLoc);
    return () => { s.emit('order:leave', id); s.off('driver:location', onLoc); s.off('connect', join); };
  }, [id]);

  useEffect(() => {
    if (!withRoute || !loc || !to) return;
    const l = lastRoute.current;
    if (l.from && Date.now() - l.at < 45000 && dist(l.from, loc) < 150) return;
    lastRoute.current = { at: Date.now(), from: loc };
    get('/maps/distance', { fromLat: loc.lat, fromLng: loc.lng, toLat: to.lat, toLng: to.lng, polyline: 'true' })
      .then((r) => setRoute(r.data)).catch(() => {});
  }, [withRoute, loc?.lat, loc?.lng, to?.lat, to?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Server status pushes (picked up / arrived / delivered) refresh the snapshot immediately
  useEffect(() => {
    if (!id) return undefined;
    const s = getSocket();
    const onStatus = (p) => { if (String(p.orderId) === String(id)) { track.mutate(); order.mutate(); } };
    s.on('delivery:status', onStatus);
    return () => { s.off('delivery:status', onStatus); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const lastAt = driver?.at || (track.data?.location ? Date.now() : null);
  return { track, order, driverLoc: loc, dest: to, route, lastAt };
}
