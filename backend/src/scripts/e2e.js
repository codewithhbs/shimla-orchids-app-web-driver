// Full COD flow against a running dev server and a seeded real database
import 'dotenv/config';
import mongoose from 'mongoose';
import { User, Address, ProductVariant, Inventory, Order } from '../models/index.js';
import { issueTokens } from '../utils/session.js';
import { redis } from '../config/redis.js';

if (process.env.NODE_ENV === 'production') throw new Error('Not for production');
const base = `http://localhost:${process.env.PORT || 5000}/api/v1`;
await mongoose.connect(process.env.MONGO_URI);

const admin = await User.findOne({ mobile: process.env.ADMIN_MOBILE || '9000000001' });
const customer = await User.findOne({ mobile: '9000000002' });
const driver = await User.findOne({ mobile: '9000000003' });
if (!admin || !customer || !driver) throw new Error('Run npm run seed first');

const sessions = new Map();
for (const u of [admin, customer, driver]) sessions.set(u.id, (await issueTokens(u)).accessToken);

async function call(user, method, path, body) {
  const res = await fetch(base + path, { method, headers: { authorization: `Bearer ${sessions.get(user.id)}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const json = await res.json();
  console.log(res.ok ? 'PASS' : 'FAIL', method, path, res.status);
  if (!res.ok) throw new Error(JSON.stringify(json));
  return json.data;
}

try {
  const address = await Address.findOne({ user: customer._id });
  const variant = await ProductVariant.findOne({ sku: 'POTATO-1-KG' });
  const before = await Inventory.findOne({ variant: variant._id });

  await call(customer, 'DELETE', '/customer/cart');
  await call(customer, 'PUT', '/customer/cart/items', { variant: variant.id, quantity: 3 });
  await call(customer, 'POST', '/customer/checkout/quote', { address: address.id });
  const { order } = await call(customer, 'POST', '/customer/orders', { address: address.id, paymentMethod: 'cod' });
  const id = order._id;

  await call(admin, 'POST', `/admin/orders/${id}/seen`);
  await call(admin, 'PATCH', `/admin/orders/${id}/status`, { status: 'accepted' });
  await call(driver, 'PATCH', '/driver/me/online', { isOnline: true });
  const delivery = await call(admin, 'POST', `/admin/orders/${id}/assign`, { driver: driver.id });
  await call(driver, 'POST', `/driver/deliveries/${delivery._id}/accept`);
  await call(admin, 'PATCH', `/admin/orders/${id}/status`, { status: 'processing' });
  await call(admin, 'PATCH', `/admin/orders/${id}/status`, { status: 'ready' });
  await call(driver, 'POST', `/driver/deliveries/${delivery._id}/pickup`);
  await call(driver, 'POST', '/driver/location', { orderId: id, lat: 31.1048, lng: 77.1734 });
  const tracking = await call(customer, 'GET', `/customer/orders/${id}/track`);
  await call(driver, 'POST', `/driver/deliveries/${delivery._id}/arrived`);
  await call(driver, 'POST', `/driver/deliveries/${delivery._id}/deliver`, { otp: tracking.deliveryOtp, cashCollected: order.total });

  const after = await Inventory.findOne({ variant: variant._id });
  const final = await Order.findById(id);
  const good = final.status === 'delivered' && final.paymentStatus === 'paid' && after.stock === before.stock - 3 && after.reserved === before.reserved;
  console.log(good ? 'ALL OK' : 'CHECK FAILED', { status: final.status, payment: final.paymentStatus, stock: [before.stock, after.stock], reserved: [before.reserved, after.reserved] });
  if (!good) process.exitCode = 1;
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
  await redis.quit();
  process.exit();
}
