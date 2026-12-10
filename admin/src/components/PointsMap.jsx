import { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps } from '../lib/googleMaps.js';

// Plots points [{lat,lng,label}] using the admin's web key
export default function PointsMap({ apiKey, center, zoom = 11, points = [], className = 'h-[420px]' }) {
  const el = useRef();
  const map = useRef();
  const markers = useRef([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let off = false;
    setError('');
    loadGoogleMaps(apiKey).then((gm) => {
      if (off || !el.current) return;
      map.current = new gm.Map(el.current, { center, zoom, mapTypeControl: false, streetViewControl: false, fullscreenControl: true });
    }).catch((e) => !off && setError(e.message));
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  useEffect(() => {
    const gm = window.google?.maps;
    if (!gm || !map.current) return;
    markers.current.forEach((m) => m.setMap(null));
    const info = new gm.InfoWindow();
    markers.current = points.map((p) => {
      const m = new gm.Marker({ position: { lat: p.lat, lng: p.lng }, map: map.current, title: p.label });
      m.addListener('click', () => { info.setContent(`<div style="font:13px sans-serif">${p.label}</div>`); info.open(map.current, m); });
      return m;
    });
    if (points.length > 1) {
      const b = new gm.LatLngBounds();
      points.forEach((p) => b.extend(p));
      map.current.fitBounds(b, 40);
    } else if (center) map.current.setCenter(points[0] || center);
  }, [points, center]);

  if (error) return <div className={`flex items-center justify-center rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500 ${className}`}>{error}</div>;
  return <div ref={el} className={`w-full overflow-hidden rounded-xl bg-stone-100 ${className}`} />;
}
