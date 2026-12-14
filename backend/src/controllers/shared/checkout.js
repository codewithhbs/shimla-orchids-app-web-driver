import mongoose from 'mongoose';
import { Order, Inventory, ProductVariant, Coupon, DeliverySlot, ServiceArea, Setting, Payment, Refund, Cart, Category, User, WalletTxn } from '../../models/index.js';
import { queues } from '../../queues/index.js';
import { logger } from '../../config/logger.js';
import { ApiError } from '../../utils/ApiError.js';
import { allocate, includedTax } from '../../utils/tax.js';
import { emit, notify } from '../admin/_helpers.js';
import { notifyOrder } from '../../services/orderNotify.js';
import { reserveCredit } from './credit.js';

export const PAYMENT_WINDOW_MS = 15 * 60 * 1000;

export async function getSetting(key, store = null) {
  const rows = await Setting.find({ key, store: { $in: [store, null] } }).lean();
  return (rows.find((r) => r.store) || rows[0])?.value;
}

// Polygon match first, then PIN code
export async function resolveArea({ pincode, location }) {
  const tries = [];
  if (location?.coordinates?.length === 2) tries.push({ polygon: { $geoIntersects: { $geometry: { type: 'Point', coordinates: [...location.coordinates] } } } });
  if (pincode) tries.push({ pincodes: String(pincode) });
  for (const match of tries) {
    const areas = await ServiceArea.find({ ...match, isActive: true }).populate('store');
    const area = areas.find((a) => a.store?.isActive);
    if (area) return area;
  }
  return null;
}

// Prices always come from the server, in paise
export async function priceItems(storeId, items, session = null, vendor = null) {
  const lines = [];
  for (const { variant, quantity, pack } of items) {
    const v = await ProductVariant.findOne({ _id: variant, isActive: true }).select(vendor ? '+vendorPacks' : '').populate('product').session(session);
    const stock = await Inventory.findOne({ store: storeId, variant, isAvailable: true }).session(session);
    // Vendors buy only in bulk units at bulk rates, never at the retail price
    const unit = vendor ? v?.vendorPacks?.find((x) => String(x._id) === String(pack)) : null;
    const packSize = unit?.size || 1;
    const available = Boolean(v?.product?.isActive && (!vendor || unit) && stock && stock.stock - stock.reserved >= quantity * packSize);
    const price = vendor ? unit?.price || 0 : stock?.price || 0;
    lines.push({
      variant: v?._id || variant, quantity, available, price, total: price * quantity,
      mrp: vendor ? 0 : stock?.mrp || 0, name: v?.product?.name, label: vendor ? unit?.label : v?.label, image: v?.product?.images?.[0],
      category: v?.product?.category, taxPercent: v?.product?.taxPercent || 0, hsn: v?.product?.hsnCode,
      ...(unit && { pack: unit._id, packSize, minQty: unit.minQty }),
    });
  }
  return lines;
}

async function inCategories(categoryId, allowed) {
  let current = categoryId;
  for (let depth = 0; current && depth < 20; depth++) {
    if (allowed.has(String(current))) return true;
    current = (await Category.findById(current).select('parent'))?.parent;
  }
  return false;
}

export async function discountFor(code, { storeId, userId, lines }, session = null) {
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase(), isActive: true }).session(session);
  const now = new Date();
  if (!coupon || (coupon.startsAt && coupon.startsAt > now) || (coupon.endsAt && coupon.endsAt < now)) throw new ApiError(422, 'Invalid or expired coupon');
  if (coupon.user && String(coupon.user) !== String(userId)) throw new ApiError(422, 'Invalid or expired coupon');
  if (coupon.stores.length && !coupon.stores.some((s) => s.equals(storeId))) throw new ApiError(422, 'Coupon not valid in your area');
  if (coupon.usageLimit && coupon.used >= coupon.usageLimit) throw new ApiError(422, 'Coupon limit reached');
  const used = await Order.countDocuments({ user: userId, coupon: coupon._id, status: { $nin: ['cancelled', 'payment_failed'] } }).session(session);
  if (coupon.perUserLimit && used >= coupon.perUserLimit) throw new ApiError(422, 'You already used this coupon');
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  if (subtotal < (coupon.minOrder || 0)) throw new ApiError(422, 'Order value too low for this coupon');
  let eligible = subtotal;
  let weights = lines.map((l) => l.total);
  if (coupon.categories.length) {
    const allowed = new Set(coupon.categories.map(String));
    weights = [];
    for (const line of lines) weights.push((await inCategories(line.category, allowed)) ? line.total : 0);
    eligible = weights.reduce((a, b) => a + b, 0);
    if (!eligible) throw new ApiError(422, 'Coupon not valid for these items');
  }
  let discount = coupon.type === 'percent' ? Math.floor((eligible * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, eligible);
  return { coupon, discount, shares: allocate(discount, weights) };
}

export async function quote({ userId, area, items, couponCode, vendor }, session = null) {
  const storeId = area.store._id;
  const lines = await priceItems(storeId, items, session, vendor);
  const short = lines.find((l) => l.minQty > l.quantity);
  if (short) throw new ApiError(422, `Minimum ${short.minQty} ${short.label} for ${short.name}`);
  const good = lines.filter((l) => l.available);
  const subtotal = good.reduce((s, l) => s + l.total, 0);
  let applied = { coupon: null, discount: 0, shares: [] };
  if (vendor) {
    // Bulk orders: flat vendor discount, no coupons
    const shares = good.map((l) => Math.floor((l.total * (vendor.bulkDiscountPercent || 0)) / 100));
    applied = { coupon: null, discount: shares.reduce((a, b) => a + b, 0), shares };
  } else if (couponCode) applied = await discountFor(couponCode, { storeId, userId, lines: good }, session);
  for (const l of lines) l.discount = 0;
  good.forEach((l, i) => { l.discount = applied.shares[i] || 0; });
  const deliveryTaxPercent = Number(await getSetting('delivery_tax_percent', storeId)) || 0;
  const free = area.freeDeliveryAbove && subtotal >= area.freeDeliveryAbove;
  const deliveryCharge = free ? 0 : area.deliveryCharge || 0;
  // Prices include tax; this is the included part
  const tax = good.reduce((s, l) => s + includedTax(l.total - l.discount, l.taxPercent), includedTax(deliveryCharge, deliveryTaxPercent));
  return { lines, subtotal, discount: applied.discount, coupon: applied.coupon, deliveryCharge, deliveryTaxPercent, tax, total: subtotal - applied.discount + deliveryCharge, minOrder: Math.max(area.minOrder || 0, vendor?.minBulkOrder || 0) };
}

// Reserves stock, slot and coupon. Gives the reservation back on cancel
export async function releaseOrder(order, session) {
  for (const item of order.items) {
    const units = item.quantity * (item.packSize || 1);
    const res = await Inventory.updateOne({ store: order.store, variant: item.variant, reserved: { $gte: units } }, { $inc: { reserved: -units } }, { session });
    if (!res.modifiedCount) throw new ApiError(409, `Stock mismatch for ${item.name || item.variant}`);
  }
  if (order.slot) await DeliverySlot.updateOne({ _id: order.slot, booked: { $gt: 0 } }, { $inc: { booked: -1 } }, { session });
  if (order.coupon) await Coupon.updateOne({ _id: order.coupon, used: { $gt: 0 } }, { $inc: { used: -1 } }, { session });
}

export async function placeOrder({ userId, address, addressId, items, slotId, couponCode, paymentMethod, actorId, storeCheck, vendor, poNumber }) {
  if (paymentMethod === 'credit' && !vendor) throw new ApiError(422, 'Credit is only for bulk vendor orders');
  const area = await resolveArea(address);
  if (!area) throw new ApiError(422, 'We do not deliver to this address yet');
  const storeId = area.store._id;
  storeCheck?.(storeId);
  if ((await getSetting('delivery_open', storeId)) === false) throw new ApiError(409, 'Delivery is closed right now');
  if (paymentMethod === 'cod' && (await getSetting('cod_enabled', storeId)) === false) throw new ApiError(409, 'Cash on delivery is not available');
  if (new Set(items.map((i) => String(i.variant))).size !== items.length) throw new ApiError(422, 'Duplicate items');

  let order;
  await mongoose.connection.transaction(async (session) => {
    const q = await quote({ userId, area, items, couponCode, vendor }, session);
    const missing = q.lines.filter((l) => !l.available);
    if (missing.length) throw new ApiError(409, 'Some items are out of stock', missing.map((l) => ({ variant: l.variant, name: l.name })));
    if (q.subtotal < q.minOrder) throw new ApiError(422, `Minimum order is Rs ${q.minOrder / 100}`);

    for (const l of q.lines) {
      const units = l.quantity * (l.packSize || 1);
      const res = await Inventory.updateOne(
        { store: storeId, variant: l.variant, $expr: { $gte: [{ $subtract: ['$stock', '$reserved'] }, units] } },
        { $inc: { reserved: units } }, { session },
      );
      if (!res.modifiedCount) throw new ApiError(409, `${l.name} is out of stock`);
    }

    let deliveryTime;
    if (slotId) {
      const slot = await DeliverySlot.findOneAndUpdate(
        { _id: slotId, store: storeId, isActive: true, $expr: { $lt: ['$booked', '$capacity'] } },
        { $inc: { booked: 1 } }, { returnDocument: 'after', session },
      );
      if (!slot) throw new ApiError(409, 'Delivery slot not available');
      deliveryTime = { from: new Date(`${slot.date}T${slot.start}:00+05:30`), to: new Date(`${slot.date}T${slot.end}:00+05:30`) };
      if (!(deliveryTime.to > new Date())) throw new ApiError(409, 'Delivery slot has passed');
    }
    if (q.coupon) {
      const res = await Coupon.updateOne(
        { _id: q.coupon._id, ...(q.coupon.usageLimit && { used: { $lt: q.coupon.usageLimit } }) },
        { $inc: { used: 1 } }, { session },
      );
      if (!res.modifiedCount) throw new ApiError(409, 'Coupon limit reached');
    }

    if (paymentMethod === 'credit') await reserveCredit(vendor._id, q.total, session);

    const status = paymentMethod === 'online' ? 'pending_payment' : 'placed';
    [order] = await Order.create([{
      number: `SO-${new mongoose.Types.ObjectId().toString().toUpperCase()}`,
      user: userId, store: storeId,
      ...(vendor && { channel: 'vendor', vendor: vendor._id, poNumber }),
      items: q.lines.map(({ variant, name, label, image, price, quantity, total, taxPercent, hsn, discount, pack, packSize }) => ({ variant, name, label, image, price, quantity, total, taxPercent, hsn, discount, pack, packSize })),
      address: addressId,
      addressSnapshot: { name: address.name, mobile: address.mobile, line1: address.line1, landmark: address.landmark, state: address.state, pincode: address.pincode, location: address.location },
      coupon: q.coupon?._id, slot: slotId, deliveryTime,
      subtotal: q.subtotal, discount: q.discount, deliveryCharge: q.deliveryCharge, deliveryTaxPercent: q.deliveryTaxPercent, deliveryHsn: await getSetting('delivery_hsn', storeId), tax: q.tax, total: q.total,
      paymentMethod, status, statusHistory: [{ status, by: actorId }],
      ...(paymentMethod === 'wallet' && { paymentStatus: 'paid' }),
    }], { session });
    if (paymentMethod === 'wallet') {
      // Debit atomically: the filter guarantees the balance never goes below zero
      const u = await User.findOneAndUpdate({ _id: userId, walletBalance: { $gte: q.total } }, { $inc: { walletBalance: -q.total } }, { returnDocument: 'after', session });
      if (!u) throw new ApiError(409, 'Insufficient wallet balance');
      await WalletTxn.create([{ user: userId, type: 'debit', reason: 'order', amount: q.total, order: order._id, balanceAfter: u.walletBalance, note: `Order ${order.number}` }], { session });
      await Payment.create([{ order: order._id, user: userId, method: 'wallet', amount: q.total, status: 'paid' }], { session });
    }
    if (paymentMethod !== 'online' && !vendor && String(actorId) === String(userId)) await Cart.deleteOne({ user: userId }, { session });
  });
  return order;
}

export async function announceNewOrder(order) {
  const payload = { id: order.id, number: order.number, total: order.total };
  emit('admins:all', 'order:new', payload);
  emit(`admins:${order.store}`, 'order:new', payload);
  const admins = await User.find({ type: 'staff', isActive: true, $or: [{ stores: { $size: 0 } }, { stores: order.store }] }).distinct('_id');
  await notify(admins, 'admin', 'New order', `Order ${order.number}`, order._id);
  await notifyOrder(order, 'placed');
}

// opts.notify=false when the customer already sees the failure in the app (e.g. payment could not start)
export async function failUnpaid(orderId, status = 'payment_failed', opts = {}) {
  let closed = null;
  await mongoose.connection.transaction(async (session) => {
    closed = null;
    const order = await Order.findOne({ _id: orderId, status: 'pending_payment' }).session(session);
    if (!order) return;
    closed = order;
    await releaseOrder(order, session);
    order.status = status;
    order.paymentStatus = 'failed';
    order.statusHistory.push({ status });
    await order.save({ session });
    await Payment.updateOne({ order: order._id, status: 'created' }, { status: 'failed' }, { session });
  });
  if (closed && status === 'payment_failed' && opts.notify !== false) await notifyOrder(closed, 'payment_failed');
}

export async function scheduleExpiry(order) {
  await queues.order.add('expire', { orderId: order.id }, { delay: PAYMENT_WINDOW_MS, jobId: `expire-${order.id}` })
    .catch((err) => logger.error({ err }, 'Expiry not scheduled'));
}

// Safe to call twice (app verify + webhook)
export async function markPaid(razorpayOrderId, razorpayPaymentId) {
  let order;
  let fresh = false;
  await mongoose.connection.transaction(async (session) => {
    fresh = false;
    const payment = await Payment.findOne({ razorpayOrderId }).session(session);
    if (!payment) throw new ApiError(404, 'Payment not found');
    order = await Order.findById(payment.order).session(session);
    if (payment.status === 'paid') return;
    Object.assign(payment, { status: 'paid', razorpayPaymentId });
    await payment.save({ session });
    order.paymentStatus = 'paid';
    if (order.status === 'pending_payment') {
      order.status = 'placed';
      order.statusHistory.push({ status: 'placed', by: order.user });
      if (order.channel !== 'vendor') await Cart.deleteOne({ user: order.user }, { session });
      fresh = true;
    } else {
      // Money arrived after the order was closed
      await Refund.create([{ order: order._id, payment: payment._id, user: order.user, amount: payment.amount, reason: 'Paid after order closed' }], { session });
    }
    await order.save({ session });
  });
  if (fresh) await announceNewOrder(order);
  return order;
}
