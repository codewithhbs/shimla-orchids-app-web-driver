import { z } from 'zod';
import { Store } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { resolveArea } from './checkout.js';
import * as maps from '../../services/maps.js';

const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);
const token = z.string().max(100).regex(/^[A-Za-z0-9_-]*$/).optional();
const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) throw new ApiError(422, 'Validation failed', r.error.flatten().fieldErrors);
  return r.data;
};

// GET /maps/autocomplete?q=rohini&sessionToken=&lat=&lng=
export async function autocomplete(req, res) {
  const q = parse(z.object({ q: z.string().trim().min(2).max(120), sessionToken: token, lat: lat.optional(), lng: lng.optional() }), req.query);
  ok(res, await maps.autocomplete({ input: q.q, sessionToken: q.sessionToken, lat: q.lat, lng: q.lng }));
}

// GET /maps/place/:placeId?sessionToken=  -> address + lat/lng
export async function place(req, res) {
  const { sessionToken } = parse(z.object({ sessionToken: token }), req.query);
  ok(res, await maps.placeDetails(String(req.params.placeId), sessionToken));
}

// GET /maps/geocode?address=  (getLatLng)
export async function geocode(req, res) {
  const { address } = parse(z.object({ address: z.string().trim().min(3).max(200) }), req.query);
  ok(res, (await maps.geocode(address)).slice(0, 8));
}

// GET /maps/reverse?lat=&lng=
export async function reverse(req, res) {
  const q = parse(z.object({ lat, lng }), req.query);
  ok(res, (await maps.reverseGeocode(q.lat, q.lng)).slice(0, 5));
}

// GET /maps/locate?lat=&lng=  -> best address + serviceability (Select Location screen)
export async function locate(req, res) {
  const q = parse(z.object({ lat, lng }), req.query);
  const results = await maps.reverseGeocode(q.lat, q.lng).catch(() => []);
  const address = results.find((r) => r.pincode) || results[0] || null;
  const found = await resolveArea({ pincode: address?.pincode, location: { coordinates: [q.lng, q.lat] } });
  ok(res, {
    lat: q.lat, lng: q.lng, address,
    serviceable: Boolean(found),
    ...(found && {
      store: { id: found.store._id, name: found.store.name },
      area: { id: found._id, name: found.name },
      deliveryCharge: found.deliveryCharge, freeDeliveryAbove: found.freeDeliveryAbove, minOrder: found.minOrder,
    }),
  });
}

// GET /maps/distance?fromLat=&fromLng=&toLat=&toLng=   or   ?storeId=&toLat=&toLng=
export async function distance(req, res) {
  const q = parse(z.object({
    fromLat: lat.optional(), fromLng: lng.optional(), storeId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    toLat: lat, toLng: lng, mode: z.enum(['DRIVE', 'TWO_WHEELER', 'WALK', 'BICYCLE']).default('TWO_WHEELER'),
    polyline: z.enum(['true', 'false']).optional(),
  }), req.query);
  let from;
  if (q.storeId) {
    const store = await Store.findById(q.storeId).select('location name').lean();
    if (!store?.location?.coordinates) throw new ApiError(404, 'Store location not set');
    from = { lat: store.location.coordinates[1], lng: store.location.coordinates[0] };
  } else if (q.fromLat !== undefined && q.fromLng !== undefined) from = { lat: q.fromLat, lng: q.fromLng };
  else throw new ApiError(422, 'Send fromLat/fromLng or storeId');
  ok(res, { from, to: { lat: q.toLat, lng: q.toLng }, ...(await maps.distance(from, { lat: q.toLat, lng: q.toLng }, { mode: q.mode, polyline: q.polyline === 'true' })) });
}

export const routes = (router, limit = []) => {
  router.get('/maps/autocomplete', ...limit, autocomplete);
  router.get('/maps/place/:placeId', ...limit, place);
  router.get('/maps/geocode', ...limit, geocode);
  router.get('/maps/reverse', ...limit, reverse);
  router.get('/maps/locate', ...limit, locate);
  router.get('/maps/distance', ...limit, distance);
};
