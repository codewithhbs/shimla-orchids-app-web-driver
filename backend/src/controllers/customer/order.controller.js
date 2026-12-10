import mongoose from 'mongoose';
import { z } from 'zod';
import { Order, Cart, Address, Delivery, Payment, Refund, Review, ProductVariant, User, WalletTxn } from '../../models/index.js';
import { razorpay, getIntegration } from '../../services/integrations.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../config/logger.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { emit, notify } from '../admin/_helpers.js';
import { getDeliveryOtp } from '../shared/otp.js';
import { invoiceUrl } from '../shared/invoice.js';
import { placeOrder, announceNewOrder, releaseOrder, failUnpaid, scheduleExpiry } from '../shared/checkout.js';

const id = z.string().regex(/^[a-f\d]{24}$/i);
export const schemas = {
  create: z.object({ address: id, slot: id.optional(), coupon: z.string().max(30).optional(), paymentMethod: z.enum(['cod', 'online', 'wallet']) }),
  cancel: z.object({ reason: z.string().max(300).optional() }),
  review: z.object({ product: id.optional(), rating: z.number().int().min(1).max(5), comment: z.string().max(1000).optional() }),
};

async function find(req) {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found');
  return order;
}

export async function create(req, res) {
  const { address: addressId, slot, coupon, paymentMethod } = req.valid.body;
  const [address, cart] = await Promise.all([Address.findOne({ _id: addressId, user: req.user._id }), Cart.findOne({ user: req.user._id })]);
  if (!address) throw new ApiError(404, 'Address not found');
  if (!cart?.items.length) throw new ApiError(409, 'Cart is empty');
  // Blocks double taps
  const lock = `checkout:${req.user.id}`;
  if (!(await redis.set(lock, 1, 'EX', 30, 'NX'))) throw new ApiError(429, 'Order is already being placed');
  try {
    const order = await placeOrder({
      userId: req.user._id, actorId: req.user._id, address: address.toObject(), addressId,
      items: cart.items.map((i) => ({ variant: i.variant, quantity: i.quantity })),
      slotId: slot, couponCode: coupon, paymentMethod,
    });
    if (paymentMethod !== 'online') {
      await announceNewOrder(order);
      return ok(res, { order }, 201);
    }
    await scheduleExpiry(order);
    try {
      const rzp = await getIntegration('razorpay');
      const rp = await (await razorpay()).orders.create({ amount: order.total, currency: 'INR', receipt: order.id });
      await Payment.create({ order: order._id, user: req.user._id, method: 'online', amount: order.total, razorpayOrderId: rp.id });
      return ok(res, { order, payment: { key: rzp.keyId, name: rzp.businessName, color: rzp.themeColor, razorpayOrderId: rp.id, amount: order.total, currency: 'INR' } }, 201);
    } catch (err) {
      logger.error({ err }, 'Razorpay order failed');
      await failUnpaid(order._id, 'payment_failed', { notify: false });
      throw new ApiError(502, 'Could not start payment');
    }
  } finally {
    await redis.del(lock);
  }
}

// Retry payment for an online order that is still awaiting payment (same Razorpay order)
export async function pay(req, res) {
  const order = await find(req);
  if (order.paymentMethod !== 'online' || order.status !== 'pending_payment' || order.paymentStatus === 'paid') throw new ApiError(409, 'This order does not need payment');
  const rzp = await getIntegration('razorpay');
  let payment = await Payment.findOne({ order: order._id, status: { $ne: 'paid' } }).sort('-createdAt');
  if (!payment?.razorpayOrderId) {
    const rp = await (await razorpay()).orders.create({ amount: order.total, currency: 'INR', receipt: order.id });
    payment = await Payment.create({ order: order._id, user: req.user._id, method: 'online', amount: order.total, razorpayOrderId: rp.id });
  }
  ok(res, { order, payment: { key: rzp.keyId, name: rzp.businessName, color: rzp.themeColor, razorpayOrderId: payment.razorpayOrderId, amount: order.total, currency: 'INR' } });
}

export async function list(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = { user: req.user._id };
  // ?status=delivered,completed  ?paymentStatus=refunded,refund_initiated (app order tabs)
  if (req.query.status) query.status = { $in: String(req.query.status).split(',').slice(0, 10) };
  if (req.query.paymentStatus) query.paymentStatus = { $in: String(req.query.paymentStatus).split(',').slice(0, 5) };
  const [items, total] = await Promise.all([Order.find(query).sort('-createdAt').skip(skip).limit(limit).lean(), Order.countDocuments(query)]);
  ok(res, items, 200, { page, limit, total });
}

export async function get(req, res) {
  const order = await find(req);
  const refunds = await Refund.find({ order: order._id }).select('amount status createdAt').lean();
  ok(res, { order, refunds });
}

export async function track(req, res) {
  const order = await find(req);
  const delivery = await Delivery.findOne({ order: order._id }).populate('driver', 'name mobile').lean();
  const live = delivery && ['picked_up', 'arrived'].includes(delivery.status);
  let location = null;
  if (live) {
    const driver = String(delivery.driver._id);
    const [pos] = await redis.geopos('drivers:geo', driver);
    if (pos && (await redis.exists(`driver:${driver}:seen`))) location = { lng: Number(pos[0]), lat: Number(pos[1]) };
  }
  ok(res, {
    status: order.status, history: order.statusHistory,
    deliveryOtp: order.status === 'out_for_delivery' ? await getDeliveryOtp(order.id) : null, deliveryTime: order.deliveryTime,
    driver: live ? { name: delivery.driver.name, mobile: delivery.driver.mobile } : null, location,
  });
}

export async function cancel(req, res) {
  let order;
  await mongoose.connection.transaction(async (session) => {
    order = await Order.findOne({ _id: req.params.id, user: req.user._id }).session(session);
    if (!order) throw new ApiError(404, 'Order not found');
    if (!['pending_payment', 'placed', 'accepted'].includes(order.status)) throw new ApiError(409, 'Order can no longer be cancelled');
    await releaseOrder(order, session);
    await Delivery.updateOne({ order: order._id }, { status: 'failed' }, { session });
    if (order.paymentMethod === 'wallet' && order.paymentStatus === 'paid') {
      // Wallet orders are refunded instantly back to the wallet
      const u = await User.findByIdAndUpdate(order.user, { $inc: { walletBalance: order.total } }, { returnDocument: 'after', session });
      await WalletTxn.create([{ user: order.user, type: 'credit', reason: 'refund', amount: order.total, order: order._id, balanceAfter: u.walletBalance, note: `Refund for ${order.number}` }], { session });
      await Refund.create([{ order: order._id, user: order.user, amount: order.total, reason: req.valid.body.reason || 'Cancelled by customer', status: 'refunded' }], { session });
      order.paymentStatus = 'refunded';
    }
    if (order.paymentMethod === 'online' && order.paymentStatus === 'paid') {
      const payment = await Payment.findOne({ order: order._id, status: 'paid' }).session(session);
      if (payment) await Refund.create([{ order: order._id, payment: payment._id, user: order.user, amount: payment.amount, reason: req.valid.body.reason || 'Cancelled by customer' }], { session });
    }
    order.status = 'cancelled';
    order.statusHistory.push({ status: 'cancelled', by: req.user._id, note: req.valid.body.reason });
    await order.save({ session });
  });
  const payload = { orderId: order.id, status: 'cancelled' };
  emit('admins:all', 'order:status', payload);
  emit(`admins:${order.store}`, 'order:status', payload);
  const delivery = await Delivery.findOne({ order: order._id });
  if (delivery) {
    emit(`user:${delivery.driver}`, 'order:status', payload);
    await notify([delivery.driver], 'driver', 'Order cancelled', `Order ${order.number}`, order._id, { type: 'delivery_cancelled' });
  }
  ok(res, order);
}

export async function review(req, res) {
  const order = await find(req);
  if (!['delivered', 'completed'].includes(order.status)) throw new ApiError(409, 'Review after delivery');
  const { product, rating, comment } = req.valid.body;
  if (product) {
    if (!(await ProductVariant.exists({ product, _id: { $in: order.items.map((i) => i.variant) } }))) throw new ApiError(422, 'Product is not in this order');
  }
  ok(res, await Review.create({ user: req.user._id, order: order._id, product: product ?? null, rating, comment }), 201);
}

export const invoice = async (req, res) => ok(res, { url: await invoiceUrl(await find(req)) });
