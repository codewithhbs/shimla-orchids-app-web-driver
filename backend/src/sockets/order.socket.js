import { Order, Delivery } from '../models/index.js';

async function canTrack(user, orderId) {
  const order = await Order.findById(orderId).select('user store');
  if (!order) return false;
  if (user.type === 'staff') return !user.stores.length || user.stores.some((s) => s.equals(order.store));
  if (user.type === 'driver') return Boolean(await Delivery.exists({ order: orderId, driver: user._id }));
  return order.user.equals(user._id);
}

export default function orderSocket(io, socket) {
  socket.on('order:join', async (orderId, ack) => {
    const allowed = await canTrack(socket.data.user, orderId).catch(() => false);
    if (allowed) socket.join(`order:${orderId}`);
    if (typeof ack === 'function') ack({ ok: allowed });
  });
  socket.on('order:leave', (orderId) => socket.leave(`order:${orderId}`));
}
