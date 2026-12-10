// Glides a map marker between GPS fixes instead of jumping every 2 s. Runs on rAF but only commits
// ~25 fps to React, and only inside the marker component, so the map itself doesn't re-render.
import { useEffect, useRef, useState } from 'react';
import { distance, bearing, lerpAngle } from '../lib/geo';

export function useGlide(target, duration = 1800) {
  const [pos, setPos] = useState(target ? { ...target, rot: target.heading ?? 0 } : null);
  const cur = useRef(pos);
  const raf = useRef(0);

  useEffect(() => {
    if (!target) return undefined;
    const from = cur.current;
    // First fix or a teleport (GPS jump / reconnect after long gap): snap
    if (!from || distance(from, target) > 1500) {
      cur.current = { ...target, rot: target.heading ?? from?.rot ?? 0 };
      setPos(cur.current);
      return undefined;
    }
    // Prefer device heading; else derive from movement (ignore jitter under 4 m)
    const moved = distance(from, target);
    const toRot = target.heading ?? (moved > 4 ? bearing(from, target) : from.rot);
    const t0 = Date.now();
    let lastCommit = 0;
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / duration);
      const e = k * (2 - k); // ease-out
      cur.current = { lat: from.lat + (target.lat - from.lat) * e, lng: from.lng + (target.lng - from.lng) * e, rot: lerpAngle(from.rot, toRot, e) };
      if (k === 1 || Date.now() - lastCommit > 40) { lastCommit = Date.now(); setPos(cur.current); }
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target?.lat, target?.lng, target?.heading]); // eslint-disable-line react-hooks/exhaustive-deps

  return pos;
}
