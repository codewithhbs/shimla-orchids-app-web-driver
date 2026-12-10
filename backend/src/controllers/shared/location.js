import { redis } from '../../config/redis.js';
import { Delivery } from '../../models/index.js';

// Used by socket and REST (background location)
export async function saveLocation(io, driverId, { orderId, lat, lng, heading, speed }) {
  const now = Date.now();
  await redis.geoadd('drivers:geo', lng, lat, driverId);
  await redis.set(`driver:${driverId}:seen`, now, 'EX', 60);
  if (!orderId) return;
  const delivery = await Delivery.findOne({ order: orderId, driver: driverId, status: { $in: ['picked_up', 'arrived'] } }).select('_id');
  if (!delivery) return;
  // heading (deg) + speed (m/s) let the customer map rotate and glide the marker smoothly
  const h = Number.isFinite(heading) && heading >= 0 ? Math.round(heading) : null;
  const v = Number.isFinite(speed) && speed >= 0 ? Math.round(speed * 10) / 10 : null;
  io.to(`order:${orderId}`).emit('driver:location', { orderId, lat, lng, heading: h, speed: v, at: now });
  // Route history sampled once per 30 s, last 500 points
  if (await redis.set(`route:${delivery._id}`, 1, 'EX', 30, 'NX')) {
    await Delivery.updateOne({ _id: delivery._id }, { $push: { route: { $each: [{ lat, lng, at: new Date(now) }], $slice: -500 } } });
  }
}
