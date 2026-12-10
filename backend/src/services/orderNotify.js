import { notify } from '../controllers/admin/_helpers.js';

// Customer-facing push + inbox message for every order status. Tap opens the order screen in the app.
const rs = (paise) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
const paidOnline = (o) => o.paymentMethod !== 'cod' && o.paymentStatus === 'paid';

const MESSAGES = {
  placed: (o) => ['Order placed 🎉', `We've received order ${o.number} for ${rs(o.total)}. We'll confirm it shortly.`],
  accepted: (o) => ['Order confirmed ✅', `Order ${o.number} is confirmed. We're picking the freshest items for you.`],
  processing: (o) => ['Packing your order 🧺', `Order ${o.number} is being packed.`],
  ready: (o) => ['Order packed 📦', `Order ${o.number} is packed and will leave the store soon.`],
  out_for_delivery: (o) => ['Out for delivery 🛵', `Order ${o.number} is on the way. Share the OTP shown in the app at delivery.`],
  arrived: (o) => ['Delivery partner has arrived 📍', `Your delivery partner is at your door with order ${o.number}.`],
  delivered: (o) => ['Order delivered 💚', `Order ${o.number} is delivered. Enjoy! Tap to rate your order.`],
  cancelled: (o) => ['Order cancelled', paidOnline(o)
    ? `Order ${o.number} was cancelled. Your refund of ${rs(o.total)} has been started.`
    : `Order ${o.number} was cancelled.`],
  payment_failed: (o) => ['Payment not completed', `Order ${o.number} was not placed because payment didn't go through. Your cart is saved, tap to try again.`],
};

// status: an order status or 'arrived'. extra: { title, body } to override the text.
export async function notifyOrder(order, status, extra = {}) {
  const make = MESSAGES[status];
  if (!make || !order?.user) return;
  const [title, body] = make(order);
  const link = status === 'payment_failed' ? '/cart' : `/order/${order._id}`;
  await notify([order.user], 'customer', extra.title || title, extra.body || body, order._id, { type: `order_${status}`, link });
}

export async function notifyRiderAssigned(order, riderName) {
  if (!order?.user) return;
  const who = riderName ? `${riderName} will deliver` : 'A delivery partner will deliver';
  await notify([order.user], 'customer', 'Delivery partner assigned 🛵', `${who} order ${order.number}.`, order._id, { type: 'order_assigned', link: `/order/${order._id}` });
}
