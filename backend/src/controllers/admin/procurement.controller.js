import mongoose from 'mongoose';
import { z } from 'zod';
import { Vendor, VendorPayment, Supplier, PurchaseOrder, SupplierPayment, Inventory, StockMovement, Product, Store } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit, storeFilter, assertStore } from './_helpers.js';
import { creditAccount } from '../shared/credit.js';

const own = (doc, req) => { doc.createdBy = req.user._id; };
const PARTY = ['name', 'mobile', 'contactPerson', 'email', 'address', 'gstin', 'isActive'];

const vendorBase = crud(Vendor, { fields: [...PARTY, 'commissionPercent', 'bulkEnabled', 'bulkDiscountPercent', 'minBulkOrder', 'creditLimit', 'creditDays'], search: ['name', 'mobile'], filters: ['isActive', 'blocked'], onCreate: own });
export const vendors = {
  ...vendorBase,
  products: async (req, res) => ok(res, await Product.find({ vendor: req.params.id }).lean()),
  account: async (req, res) => {
    const vendor = await Vendor.findById(req.params.id).lean();
    if (!vendor) throw new ApiError(404, 'Vendor not found');
    ok(res, { name: vendor.name, ...(await creditAccount(vendor)) });
  },
  // Block stops portal and shop ordering. Unblock gives portal access back
  block: async (req, res) => {
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) throw new ApiError(404, 'Vendor not found');
    const { blocked } = req.valid.body;
    vendor.set(blocked ? { blocked } : { blocked, isActive: true, bulkEnabled: true, approval: vendor.selfRegistered ? 'approved' : vendor.approval });
    await vendor.save();
    await audit(req, 'vendor.block', vendor, req.valid.body);
    ok(res, vendor);
  },
  // Money received from the vendor, or a credit note for returned goods
  addPayment: async (req, res) => {
    if (!(await Vendor.exists({ _id: req.params.id }))) throw new ApiError(404, 'Vendor not found');
    const payment = await VendorPayment.create({ ...req.valid.body, vendor: req.params.id, createdBy: req.user._id });
    await audit(req, 'vendor.payment', payment, req.valid.body);
    ok(res, payment, 201);
  },
};

// balanceDue changes only through purchase receive and payments
export const suppliers = crud(Supplier, { fields: [...PARTY, 'products'], search: ['name', 'mobile'], filters: ['isActive'], onCreate: own });

const id = z.string().regex(/^[a-f\d]{24}$/i);
export const schemas = {
  purchase: z.object({
    supplier: id, store: id, expectedAt: z.coerce.date().optional(),
    items: z.array(z.object({ variant: id, quantity: z.number().int().min(1), purchasePrice: z.number().int().min(0) })).min(1),
  }),
  receive: z.object({ items: z.array(z.object({ variant: id, quantity: z.number().int().min(1), mrp: z.number().int().min(0).optional(), price: z.number().int().min(0).optional() })).min(1) }),
  block: z.object({ blocked: z.boolean() }),
  vendorPayment: z.object({ amount: z.number().int().min(1), mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'credit_note']), reference: z.string().max(100).optional(), note: z.string().max(300).optional() }),
  payment: z.object({ supplier: id, purchaseOrder: id.optional(), amount: z.number().int().min(1), mode: z.enum(['cash', 'upi', 'bank', 'cheque']), reference: z.string().optional() }),
};

async function findPO(req, session) {
  const po = await PurchaseOrder.findById(req.params.id).session(session || null);
  if (!po) throw new ApiError(404, 'Purchase order not found');
  assertStore(req, po.store);
  return po;
}

const listWith = (Model, getQuery, populate) => async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const query = getQuery(req);
  if (req.query.supplier) query.supplier = String(req.query.supplier);
  const [items, total] = await Promise.all([
    Model.find(query).sort('-createdAt').skip(skip).limit(limit).populate(populate).lean(), Model.countDocuments(query),
  ]);
  ok(res, items, 200, { page, limit, total });
};

export const purchases = {
  list: listWith(PurchaseOrder, (req) => ({ ...storeFilter(req), ...(req.query.status && { status: String(req.query.status) }) }), 'supplier store'),
  get: async (req, res) => ok(res, await (await findPO(req)).populate('supplier store items.variant')),
  create: async (req, res) => {
    const data = req.valid.body;
    assertStore(req, data.store);
    if (!(await Supplier.exists({ _id: data.supplier, isActive: true })) || !(await Store.exists({ _id: data.store }))) throw new ApiError(422, 'Invalid supplier or store');
    if (new Set(data.items.map((i) => i.variant)).size !== data.items.length) throw new ApiError(422, 'Duplicate variant');
    const total = data.items.reduce((sum, i) => sum + i.quantity * i.purchasePrice, 0);
    const po = await PurchaseOrder.create({ ...data, total, number: `PO-${new mongoose.Types.ObjectId().toString().toUpperCase()}`, createdBy: req.user._id });
    await audit(req, 'purchase.create', po);
    ok(res, po, 201);
  },
  update: async (req, res) => {
    const po = await findPO(req);
    if (po.status !== 'draft') throw new ApiError(409, 'Only draft orders can be edited');
    const data = req.valid.body;
    assertStore(req, data.store);
    if (!(await Supplier.exists({ _id: data.supplier, isActive: true })) || !(await Store.exists({ _id: data.store }))) throw new ApiError(422, 'Invalid supplier or store');
    if (new Set(data.items.map((i) => i.variant)).size !== data.items.length) throw new ApiError(422, 'Duplicate variant');
    po.set({ ...data, total: data.items.reduce((sum, i) => sum + i.quantity * i.purchasePrice, 0) });
    await po.save();
    await audit(req, 'purchase.update', po);
    ok(res, po);
  },
  remove: async (req, res) => {
    const po = await findPO(req);
    const result = await PurchaseOrder.deleteOne({ _id: po._id, status: 'draft' });
    if (!result.deletedCount) throw new ApiError(409, 'Only draft orders can be deleted');
    await audit(req, 'purchase.delete', po);
    ok(res, { id: po._id });
  },
  setStatus: async (req, res) => {
    const po = await findPO(req);
    const { status } = req.valid.body;
    const allowed = { draft: ['ordered', 'cancelled'], ordered: ['cancelled'] };
    if (!allowed[po.status]?.includes(status)) throw new ApiError(409, `Cannot move from ${po.status} to ${status}`);
    po.status = status;
    await po.save();
    await audit(req, 'purchase.status', po, { status });
    ok(res, po);
  },
  // Adds stock and increases supplier balance
  receive: async (req, res) => {
    let po;
    await mongoose.connection.transaction(async (session) => {
      po = await findPO(req, session);
      if (!['ordered', 'partial'].includes(po.status)) throw new ApiError(409, 'Order is not open for receiving');
      let value = 0;
      for (const row of req.valid.body.items) {
        const item = po.items.find((i) => String(i.variant) === row.variant);
        if (!item || item.received + row.quantity > item.quantity) throw new ApiError(422, 'Received quantity is more than ordered');
        item.received += row.quantity;
        value += row.quantity * item.purchasePrice;
        let stock = await Inventory.findOne({ store: po.store, variant: row.variant }).session(session);
        if (!stock) {
          if (row.mrp === undefined || row.price === undefined) throw new ApiError(422, 'mrp and price needed for new stock item');
          stock = new Inventory({ store: po.store, variant: row.variant, mrp: row.mrp, price: row.price });
        }
        stock.stock += row.quantity;
        if (row.mrp !== undefined) stock.mrp = row.mrp;
        if (row.price !== undefined) stock.price = row.price;
        if (stock.price > stock.mrp) throw new ApiError(422, 'Price cannot exceed MRP');
        await stock.save({ session });
        await StockMovement.create([{ inventory: stock._id, type: 'purchase', quantity: row.quantity, purchaseOrder: po._id, by: req.user._id }], { session });
      }
      po.status = po.items.every((i) => i.received >= i.quantity) ? 'received' : 'partial';
      await po.save({ session });
      await Supplier.updateOne({ _id: po.supplier }, { $inc: { balanceDue: value } }, { session });
    });
    await audit(req, 'purchase.receive', po, req.valid.body);
    ok(res, po);
  },
};

export const supplierPayments = {
  list: listWith(SupplierPayment, () => ({}), 'supplier purchaseOrder'),
  create: async (req, res) => {
    const data = req.valid.body;
    let payment;
    await mongoose.connection.transaction(async (session) => {
      const updated = await Supplier.updateOne({ _id: data.supplier, balanceDue: { $gte: data.amount } }, { $inc: { balanceDue: -data.amount } }, { session });
      if (!updated.modifiedCount) throw new ApiError(409, 'Amount is more than balance due');
      if (data.purchaseOrder && !(await PurchaseOrder.exists({ _id: data.purchaseOrder, supplier: data.supplier }).session(session))) throw new ApiError(422, 'Purchase order does not match supplier');
      [payment] = await SupplierPayment.create([{ ...data, createdBy: req.user._id }], { session });
    });
    await audit(req, 'supplier.payment', payment, data);
    ok(res, payment, 201);
  },
};
