// Google Maps Platform helpers (server key). Results cached in Redis.
import crypto from 'node:crypto';
import { redis } from '../config/redis.js';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';
import { Setting } from '../models/index.js';

const DEFAULT = { enabled: true, serverKey: '', country: 'in', language: 'en', defaultLat: 28.7041, defaultLng: 77.1025 };

async function config() {
  const row = await Setting.findOne({ key: 'maps.google', store: null }).lean();
  return { ...DEFAULT, ...(row?.value || {}) };
}

async function need() {
  const c = await config();
  if (!c.enabled) throw new ApiError(503, 'Maps disabled by admin');
  if (!c.serverKey) throw new ApiError(503, 'Maps server key not configured');
  return c;
}

const hash = (v) => crypto.createHash('sha1').update(JSON.stringify(v)).digest('hex');
async function cached(kind, input, ttl, fn) {
  const key = `maps:${kind}:${hash(input)}`;
  const hit = await redis.get(key).catch(() => null);
  if (hit) return JSON.parse(hit);
  const value = await fn();
  if (value !== undefined) await redis.set(key, JSON.stringify(value), 'EX', ttl).catch(() => {});
  return value;
}

async function call(url, init = {}) {
  let res;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
  } catch (err) {
    logger.error({ err }, 'Google Maps request failed');
    throw new ApiError(502, 'Maps service unreachable');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json.error?.message || json.error_message || `Google returned ${res.status}`;
    throw new ApiError(res.status === 429 ? 429 : 502, msg);
  }
  return json;
}

const round = (n, d = 5) => Math.round(Number(n) * 10 ** d) / 10 ** d;

/* ---------- Normalizers ---------- */

// Geocoding API result -> flat address
export function simplify(r) {
  const get = (type) => r.address_components?.find((c) => c.types.includes(type))?.long_name;
  return {
    address: r.formatted_address,
    line1: [get('premise'), get('street_number'), get('route')].filter(Boolean).join(', ') || undefined,
    area: get('sublocality_level_1') || get('sublocality') || get('neighborhood') || get('locality'),
    city: get('locality') || get('administrative_area_level_3') || get('administrative_area_level_2'),
    district: get('administrative_area_level_2'),
    state: get('administrative_area_level_1'),
    country: get('country'),
    pincode: get('postal_code'),
    lat: r.geometry?.location?.lat,
    lng: r.geometry?.location?.lng,
    placeId: r.place_id,
  };
}

// Places API (New) place -> flat address
function fromPlace(p) {
  const get = (type) => p.addressComponents?.find((c) => c.types.includes(type))?.longText;
  return {
    name: p.displayName?.text,
    address: p.formattedAddress,
    line1: [get('premise'), get('street_number'), get('route')].filter(Boolean).join(', ') || undefined,
    area: get('sublocality_level_1') || get('sublocality') || get('neighborhood') || get('locality'),
    city: get('locality') || get('administrative_area_level_3') || get('administrative_area_level_2'),
    district: get('administrative_area_level_2'),
    state: get('administrative_area_level_1'),
    country: get('country'),
    pincode: get('postal_code'),
    lat: p.location?.latitude,
    lng: p.location?.longitude,
    placeId: p.id,
  };
}

/* ---------- Geocoding API ---------- */

async function geocodeRaw(params) {
  const c = await need();
  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  for (const [k, v] of Object.entries({ ...params, key: c.serverKey, language: c.language })) if (v) url.searchParams.set(k, v);
  if (params.address && c.country) { url.searchParams.set('region', c.country); url.searchParams.set('components', `country:${c.country}`); }
  const json = await call(url);
  if (!['OK', 'ZERO_RESULTS'].includes(json.status)) throw new ApiError(502, json.error_message || `Geocoding: ${json.status}`);
  return (json.results || []).map(simplify);
}

// Address / pincode text -> lat,lng (getLatLng)
export const geocode = (address) => cached('geo', address.toLowerCase().trim(), 7 * 86400, () => geocodeRaw({ address }));

// lat,lng -> address
export const reverseGeocode = (lat, lng) => cached('rev', [round(lat), round(lng)], 7 * 86400, () => geocodeRaw({ latlng: `${round(lat)},${round(lng)}` }));

/* ---------- Places API (New) ---------- */

// Search-as-you-type suggestions. Pass the same sessionToken until place details is called (cheaper billing).
export async function autocomplete({ input, sessionToken, lat, lng, radius = 30000 }) {
  const c = await need();
  const body = { input, languageCode: c.language, ...(c.country && { includedRegionCodes: [c.country] }), ...(sessionToken && { sessionToken }) };
  const bias = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : { lat: c.defaultLat, lng: c.defaultLng };
  body.locationBias = { circle: { center: { latitude: bias.lat, longitude: bias.lng }, radius: Math.min(radius, 50000) } };
  if (Number.isFinite(lat) && Number.isFinite(lng)) body.origin = { latitude: lat, longitude: lng };
  const json = await cached('ac', { ...body, sessionToken: undefined }, 86400, () => call('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': c.serverKey },
    body: JSON.stringify(body),
  }));
  return (json.suggestions || []).filter((s) => s.placePrediction).map(({ placePrediction: p }) => ({
    placeId: p.placeId,
    text: p.text?.text,
    main: p.structuredFormat?.mainText?.text || p.text?.text,
    secondary: p.structuredFormat?.secondaryText?.text || '',
    distanceMeters: p.distanceMeters,
  }));
}

// placeId -> full address + lat,lng
export async function placeDetails(placeId, sessionToken) {
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) throw new ApiError(422, 'Invalid placeId');
  const c = await need();
  return cached('place', placeId, 7 * 86400, async () => {
    const url = new URL(`https://places.googleapis.com/v1/places/${placeId}`);
    url.searchParams.set('languageCode', c.language);
    if (sessionToken) url.searchParams.set('sessionToken', sessionToken);
    const json = await call(url, { headers: { 'X-Goog-Api-Key': c.serverKey, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,addressComponents' } });
    return fromPlace(json);
  });
}

/* ---------- Routes API ---------- */

export function haversine(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

// Road distance + ETA. Falls back to straight line (approx 20 km/h) if Google not set / fails.
export async function distance(from, to, { mode = 'TWO_WHEELER', polyline = false } = {}) {
  const straight = haversine(from, to);
  const fallback = { distanceMeters: Math.round(straight * 1.3), durationSeconds: Math.round((straight * 1.3) / 5.5), straightMeters: straight, source: 'estimate' };
  let c;
  try { c = await need(); } catch { return fallback; }
  const input = { f: [round(from.lat, 4), round(from.lng, 4)], t: [round(to.lat, 4), round(to.lng, 4)], mode, polyline };
  try {
    return await cached('route', input, 600, async () => {
      const json = await call('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json', 'X-Goog-Api-Key': c.serverKey,
          'X-Goog-FieldMask': `routes.distanceMeters,routes.duration${polyline ? ',routes.polyline.encodedPolyline' : ''}`,
        },
        body: JSON.stringify({
          origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
          destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
          travelMode: mode, ...(mode !== 'WALK' && mode !== 'BICYCLE' && { routingPreference: 'TRAFFIC_AWARE' }),
          languageCode: c.language, units: 'METRIC',
        }),
      });
      const r = json.routes?.[0];
      if (!r) return { ...fallback, source: 'estimate' };
      return {
        distanceMeters: r.distanceMeters, durationSeconds: Number(String(r.duration || '0s').replace('s', '')),
        straightMeters: straight, polyline: r.polyline?.encodedPolyline, source: 'google',
      };
    });
  } catch (err) {
    logger.warn({ err: err.message }, 'Routes API failed, using estimate');
    return fallback;
  }
}

/* ---------- Admin test ---------- */

export async function testAll(address = 'Rohini, Delhi') {
  const run = async (name, fn) => {
    const t = Date.now();
    try { const data = await fn(); return { api: name, ok: true, ms: Date.now() - t, data }; }
    catch (err) { return { api: name, ok: false, ms: Date.now() - t, error: err.message }; }
  };
  const geo = await run('Geocoding API', async () => (await geocodeRaw({ address }))[0] || null);
  const p = geo.data;
  return Promise.all([
    geo,
    run('Reverse Geocoding', async () => (p ? (await geocodeRaw({ latlng: `${p.lat},${p.lng}` }))[0]?.address : null)),
    run('Places API (New) – Autocomplete', async () => (await autocomplete({ input: address.slice(0, 20) })).slice(0, 3).map((s) => s.text)),
    run('Routes API', async () => {
      if (!p) return null;
      const r = await distance({ lat: p.lat, lng: p.lng }, { lat: p.lat + 0.02, lng: p.lng + 0.02 });
      if (r.source !== 'google') throw new Error('Routes API not enabled for this key');
      return `${(r.distanceMeters / 1000).toFixed(1)} km · ${Math.round(r.durationSeconds / 60)} min`;
    }),
  ]);
}
