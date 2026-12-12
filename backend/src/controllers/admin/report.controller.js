import { Order, Supplier, PurchaseOrder, SupplierPayment, Vendor, Product, ProductVariant, DriverEarning, Payment, Inventory, Delivery, Refund } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { dateRange, storeFilter, assertStore, audit } from './_helpers.js';
import { getSetting } from '../shared/checkout.js';
import { itemDiscounts } from '../../utils/tax.js';
import { invoiceUrl } from '../shared/invoice.js';
import { queueInvoice } from '../shared/fulfil.js';
import { queues } from '../../queues/index.js';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getR2 } from '../../config/r2.js';

export async function supplierLedger(req, res) {
  const supplier = await Supplier.findById(req.params.id).lean();
  if (!supplier) throw new ApiError(404, 'Supplier not found');
  const [purchases, payments] = await Promise.all([
    PurchaseOrder.find({ supplier: supplier._id, ...dateRange(req.query) }).sort('createdAt').lean(),
    SupplierPayment.find({ supplier: supplier._id, ...dateRange(req.query, 'paidAt') }).sort('paidAt').lean(),
  ]);
  const received = (po) => po.items.reduce((s, i) => s + (i.received || 0) * i.purchasePrice, 0);
  const entries = [
    ...purchases.filter(received).map((p) => ({ date: p.createdAt, type: 'purchase', ref: p.number, amount: received(p) })),
    ...payments.map((p) => ({ date: p.paidAt, type: 'payment', ref: p.reference || p.mode, amount: -p.amount })),
  ].sort((a, b) => a.date - b.date);
  ok(res, { supplier, balanceDue: supplier.balanceDue, entries });
}

// Delivered orders, less coupon share (if vendor bears it) and refunds. Date = order date
export async function vendorSettlement(req, res) {
  const vendor = await Vendor.findById(req.params.id).lean();
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  const bearer = req.query.couponBy || (await getSetting('coupon_borne_by')) || 'vendor';
  if (!['vendor', 'platform'].includes(bearer)) throw new ApiError(422, 'couponBy must be vendor or platform');
  const products = await Product.find({ vendor: vendor._id }).distinct('_id');
  const variants = await ProductVariant.find({ product: { $in: products } }).distinct('_id');
  const mine = new Set(variants.map(String));
  const orders = await Order.find({ status: { $in: ['delivered', 'completed'] }, 'items.variant': { $in: variants }, ...dateRange(req.query) }).lean();
  const refunds = await Refund.find({ order: { $in: orders.map((o) => o._id) }, status: { $in: ['initiated', 'refunded'] } }).lean();
  // Item refunds are charged to the vendor of that item; amount-only refunds are shared by value
  const refunded = new Map();
  const itemRefunds = new Map();
  for (const r of refunds) {
    const key = String(r.order);
    if (!r.items?.length) refunded.set(key, (refunded.get(key) || 0) + r.amount);
    else for (const i of r.items) itemRefunds.set(`${key}:${i.variant}`, (itemRefunds.get(`${key}:${i.variant}`) || 0) + i.amount);
  }
  const totals = { orders: orders.length, quantity: 0, sales: 0, couponDiscount: 0, refunds: 0 };
  for (const order of orders) {
    const discounts = itemDiscounts(order);
    let gross = 0;
    let discount = 0;
    let paid = 0;
    order.items.forEach((item, n) => {
      if (!mine.has(String(item.variant))) return;
      totals.quantity += item.quantity;
      gross += item.total;
      discount += discounts[n];
      paid += item.total - discounts[n];
      totals.refunds += itemRefunds.get(`${order._id}:${item.variant}`) || 0;
    });
    const borne = bearer === 'vendor' ? discount : 0;
    // Refund is order level, so the vendor takes a proportional share
    const share = order.total ? Math.round(((refunded.get(String(order._id)) || 0) * paid) / order.total) : 0;
    totals.sales += gross;
    totals.couponDiscount += borne;
    totals.refunds += Math.min(share, gross - borne);
  }
  const netSales = totals.sales - totals.couponDiscount - totals.refunds;
  const commission = Math.round((netSales * vendor.commissionPercent) / 100);
  ok(res, { vendor: vendor.name, couponBorneBy: bearer, ...totals, netSales, commission, payable: netSales - commission });
}

export async function driverReport(req, res) {
  const orders = await Order.find({ ...storeFilter(req), status: { $in: ['delivered', 'completed'] }, ...dateRange(req.query) }).distinct('_id');
  const deliveries = await Delivery.find({ order: { $in: orders } }).select('_id driver order').populate('driver', 'name mobile').lean();
  const [earnings, cod] = await Promise.all([
    DriverEarning.find({ delivery: { $in: deliveries.map((d) => d._id) } }).lean(),
    Payment.find({ order: { $in: orders }, method: 'cod', status: 'paid' }).lean(),
  ]);
  const rows = new Map();
  for (const d of deliveries) {
    const key = String(d.driver?._id);
    const r = rows.get(key) || { driver: d.driver, deliveries: 0, earned: 0, pending: 0, cash: 0 };
    r.deliveries += 1;
    for (const e of earnings.filter((x) => String(x.delivery) === String(d._id))) { r.earned += e.amount; if (e.status === 'pending') r.pending += e.amount; }
    for (const p of cod.filter((x) => String(x.order) === String(d.order))) r.cash += p.amount;
    rows.set(key, r);
  }
  ok(res, [...rows.values()]);
}

export async function stockReport(req, res) {
  const rows = await Inventory.find(storeFilter(req)).populate('store', 'name').populate({ path: 'variant', populate: { path: 'product', select: 'name' } }).lean();
  ok(res, rows.map((r) => ({ store: r.store?.name, product: r.variant?.product?.name, variant: r.variant?.label, stock: r.stock, reserved: r.reserved, value: r.stock * r.price })));
}

async function findOrder(req) {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  assertStore(req, order.store);
  return order;
}

export const invoice = async (req, res) => ok(res, { url: await invoiceUrl(await findOrder(req)) });

export async function regenerateInvoice(req, res) {
  const order = await findOrder(req);
  if (!['delivered', 'completed'].includes(order.status)) throw new ApiError(409, 'Order is not delivered');
  await Order.updateOne({ _id: order._id }, { $unset: { invoiceKey: 1 } });
  await queues.invoice.remove(`invoice-${order.id}`);
  await queueInvoice(order._id);
  await audit(req, 'invoice.regenerate', order);
  ok(res, { queued: true });
}

export async function proof(req, res) {
  const order = await findOrder(req);
  const delivery = await Delivery.findOne({ order: order._id });
  if (!delivery?.proofKey) throw new ApiError(404, 'No delivery proof');
  const { client, cfg } = await getR2();
  ok(res, { url: await getSignedUrl(client, new GetObjectCommand({ Bucket: cfg.privateBucket, Key: delivery.proofKey }), { expiresIn: 300 }) });
}
