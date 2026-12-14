// Vendor (bulk buyer) portal. Staff add the vendor in Admin > Vendors and switch "Bulk ordering" on.
// The vendor logs in on the website with that mobile number (same OTP login as customers).
import { z } from 'zod';
import { Vendor, VendorPayment, Order, Address, Product, ProductVariant, Inventory, User } from '../../models/index.js';
import { redis } from '../../config/redis.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { searchProductIds } from '../../services/productIndex.js';
import { placeOrder, quote, resolveArea, announceNewOrder } from '../shared/checkout.js';
import { notify } from '../admin/_helpers.js';
import { startOnlinePayment } from './order.controller.js';
import { creditAccount, markVendorPaid } from '../shared/credit.js';
import { razorpay, getIntegration } from '../../services/integrations.js';
import { validSignature, verifySchema } from './payment.controller.js';

const id = z.string().regex(/^[a-f\d]{24}$/i);
const items = z.array(z.object({ variant: id, pack: id, quantity: z.number().int().min(1).max(10000) })).min(1).max(200);
export const schemas = {
  quote: z.object({ address: id, items }),
  order: z.object({ address: id, items, slot: id.optional(), paymentMethod: z.enum(['cod', 'online', 'wallet', 'credit']), poNumber: z.string().trim().max(40).optional() }),
  register: z.object({
    name: z.string().trim().min(3).max(100),
    contactPerson: z.string().trim().min(2).max(80),
    address: z.string().trim().min(10).max(300),
    email: z.string().trim().email().max(120).optional().or(z.literal('').transform(() => undefined)),
    gstin: z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]{3}$/, 'Enter a valid 15 character GSTIN').optional().or(z.literal('').transform(() => undefined)),
  }),
  pay: z.object({ amount: z.number().int().min(100) }),
  verify: verifySchema,
};

const approved = (mobile) => ({ mobile, isActive: true, bulkEnabled: true, blocked: { $ne: true } });

// null = normal customer. 'approved' or 'blocked' = vendor account: portal only, no retail buying
export async function vendorState(mobile) {
  const v = await Vendor.findOne({ mobile }).select('isActive bulkEnabled approval selfRegistered blocked').lean();
  if (!v) return null;
  if (v.blocked || v.approval === 'rejected') return 'blocked';
  if (v.bulkEnabled) return v.isActive ? 'approved' : 'blocked';
  if (v.approval === 'pending') return null; // old application from before auto approval: register once more
  return v.selfRegistered ? 'blocked' : null;
}

export async function status(req, res) {
  const state = await vendorState(req.user.mobile);
  ok(res, { state, isVendor: Boolean(state) });
}

// Blocks retail cart and checkout for vendor accounts (website and app)
export async function retailOnly(req, res, next) {
  if (await vendorState(req.user.mobile)) throw new ApiError(403, 'This is a vendor account. Order from the vendor portal on our website.');
  next();
}

// Self registration is approved at once. Staff can block the account later
export async function register(req, res) {
  const existing = await Vendor.findOne({ mobile: req.user.mobile });
  if (existing && existing.approval !== 'pending') throw new ApiError(409, 'This number is already registered with us. Contact support.');
  const vendor = existing || new Vendor({ mobile: req.user.mobile, createdBy: req.user._id });
  vendor.set({ ...req.valid.body, approval: 'approved', selfRegistered: true, bulkEnabled: true, isActive: true });
  await vendor.save();
  const staff = await User.find({ type: 'staff', isActive: true, stores: { $size: 0 } }).distinct('_id');
  await notify(staff, 'admin', 'New vendor registered', `${vendor.name} (${vendor.mobile})`, undefined, { type: 'general' });
  ok(res, { state: 'approved' }, 201);
}

export async function onlyVendor(req, res, next) {
  const vendor = await Vendor.findOne(approved(req.user.mobile)).lean();
  if (!vendor) throw new ApiError(403, 'This number is not approved for bulk orders. Contact us to become a vendor.');
  req.vendor = vendor;
  next();
}

async function areaFor(req, addressId) {
  const address = await Address.findOne({ _id: addressId, user: req.user._id });
  if (!address) throw new ApiError(404, 'Address not found');
  const area = await resolveArea(address);
  if (!area) throw new ApiError(422, 'We do not deliver to this address yet');
  return { address, area };
}

export async function me(req, res) {
  const { name, bulkDiscountPercent = 0, minBulkOrder = 0 } = req.vendor;
  const { creditLimit, available, overdue } = await creditAccount(req.vendor);
  ok(res, { name, bulkDiscountPercent, minBulkOrder, creditLimit, available, overdue });
}

// Dashboard, outstanding bills, statement and business profile
export async function account(req, res) {
  const { name, contactPerson, mobile, email, gstin, address, bulkDiscountPercent = 0, minBulkOrder = 0 } = req.vendor;
  ok(res, { name, contactPerson, mobile, email, gstin, address, bulkDiscountPercent, minBulkOrder, ...(await creditAccount(req.vendor)) });
}

export async function orders(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = { user: req.user._id, vendor: req.vendor._id };
  const [rows, total] = await Promise.all([
    Order.find(query).sort('-createdAt').skip(skip).limit(limit).select('number createdAt status total paymentMethod poNumber invoiceKey invoiceNumber items.variant items.pack items.name items.label items.quantity items.price').lean(),
    Order.countDocuments(query),
  ]);
  ok(res, rows.map(({ invoiceKey, ...o }) => ({ ...o, hasInvoice: Boolean(invoiceKey) })), 200, { page, limit, total });
}

// Pay outstanding dues online
export async function payDues(req, res) {
  const { amount } = req.valid.body;
  const { outstanding } = await creditAccount(req.vendor);
  if (amount > outstanding) throw new ApiError(409, 'Amount is more than your outstanding');
  const rzp = await getIntegration('razorpay');
  const rp = await (await razorpay()).orders.create({ amount, currency: 'INR', receipt: `vp-${req.vendor._id}` });
  await VendorPayment.create({ vendor: req.vendor._id, amount, mode: 'razorpay', status: 'created', razorpayOrderId: rp.id, createdBy: req.user._id });
  ok(res, { key: rzp.keyId, name: rzp.businessName, color: rzp.themeColor, razorpayOrderId: rp.id, amount, currency: 'INR' }, 201);
}

export async function verifyDues(req, res) {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.valid.body;
  if (!validSignature(`${orderId}|${paymentId}`, signature, (await getIntegration('razorpay')).keySecret)) throw new ApiError(400, 'Payment verification failed');
  if (!(await VendorPayment.exists({ razorpayOrderId: orderId, vendor: req.vendor._id }))) throw new ApiError(404, 'Payment not found');
  await markVendorPaid(orderId, paymentId);
  ok(res, await creditAccount(req.vendor));
}

export async function catalog(req, res) {
  if (!/^[a-f\d]{24}$/i.test(String(req.query.address || ''))) throw new ApiError(422, 'Choose a delivery address');
  const { area } = await areaFor(req, String(req.query.address));
  const store = area.store._id;
  const { page, limit, skip } = paginate(req.query);
  const stocked = await Inventory.find({ store, isAvailable: true }).distinct('variant');
  // Only items that have a vendor unit and rate
  const sellable = { _id: { $in: stocked }, isActive: true, 'vendorPacks.0': { $exists: true } };
  const productIds = await ProductVariant.find(sellable).distinct('product');
  const query = { _id: { $in: productIds }, isActive: true };
  const q = String(req.query.q || '').trim();
  let rows;
  let total;
  if (q) {
    const allowed = new Set((await Product.find(query).distinct('_id')).map(String));
    const hits = (await searchProductIds(q)).filter((x) => allowed.has(x));
    total = hits.length;
    const found = await Product.find({ _id: { $in: hits.slice(skip, skip + limit) } }).lean();
    const byId = new Map(found.map((p) => [String(p._id), p]));
    rows = hits.slice(skip, skip + limit).map((x) => byId.get(x)).filter(Boolean);
  } else {
    [rows, total] = await Promise.all([Product.find(query).sort('name').skip(skip).limit(limit).lean(), Product.countDocuments(query)]);
  }
  const variants = await ProductVariant.find({ ...sellable, product: { $in: rows.map((r) => r._id) } }).select('+vendorPacks').lean();
  const stock = await Inventory.find({ store, variant: { $in: variants.map((v) => v._id) } }).select('variant stock reserved').lean();
  const free = new Map(stock.map((s) => [String(s.variant), Math.max(s.stock - s.reserved, 0)]));
  ok(res, rows.map((p) => ({
    _id: p._id, name: p.name, images: p.images, badges: p.badges,
    variants: variants.filter((v) => String(v.product) === String(p._id)).map((v) => ({
      _id: v._id, label: v.label,
      packs: v.vendorPacks.map((k) => ({ _id: k._id, label: k.label, size: k.size, price: k.price, minQty: k.minQty, available: Math.floor((free.get(String(v._id)) || 0) / k.size) })),
    })),
  })), 200, { page, limit, total });
}

export async function bulkQuote(req, res) {
  const { area } = await areaFor(req, req.valid.body.address);
  const { coupon, ...result } = await quote({ userId: req.user._id, area, items: req.valid.body.items, vendor: req.vendor });
  ok(res, { ...result, store: area.store._id });
}

export async function createOrder(req, res) {
  const { address: addressId, items: wanted, slot, paymentMethod, poNumber } = req.valid.body;
  const { address } = await areaFor(req, addressId);
  const lock = `checkout:${req.user.id}`;
  if (!(await redis.set(lock, 1, 'EX', 30, 'NX'))) throw new ApiError(429, 'Order is already being placed');
  try {
    const order = await placeOrder({ userId: req.user._id, actorId: req.user._id, address: address.toObject(), addressId, items: wanted, slotId: slot, paymentMethod, poNumber, vendor: req.vendor });
    if (paymentMethod !== 'online') {
      await announceNewOrder(order);
      return ok(res, { order }, 201);
    }
    return ok(res, { order, payment: await startOnlinePayment(req, order) }, 201);
  } finally {
    await redis.del(lock);
  }
}
