import mongoose from 'mongoose';
import { z } from 'zod';
import { Inventory, StockMovement, ProductVariant, Store } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { audit, pick, storeFilter, assertStore } from './_helpers.js';

const paise = z.number().int().min(0);

export const schemas = {
  create: z.object({
    store: z.string(), variant: z.string(), mrp: paise, price: paise,
    stock: z.number().min(0).default(0), lowStockAt: z.number().min(0).optional(),
  }),
  update: z.object({ mrp: paise.optional(), price: paise.optional(), lowStockAt: z.number().min(0).optional(), isAvailable: z.boolean().optional() }),
  adjust: z.object({ type: z.enum(['purchase', 'return', 'wastage', 'damage', 'adjustment']), quantity: z.number().refine((n) => n !== 0), note: z.string().optional() }),
};

async function find(req) {
  const doc = await Inventory.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Inventory not found');
  assertStore(req, doc.store);
  return doc;
}

export async function list(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = storeFilter(req);
  if (req.query.variant) query.variant = String(req.query.variant);
  if (req.query.lowStock === 'true') query.$expr = { $lte: ['$stock', '$lowStockAt'] };
  const [items, total] = await Promise.all([
    Inventory.find(query).sort('stock').skip(skip).limit(limit).populate([{ path: 'store' }, { path: 'variant', populate: 'product' }]).lean(),
    Inventory.countDocuments(query),
  ]);
  ok(res, items, 200, { page, limit, total });
}

export async function create(req, res) {
  const data = req.valid.body;
  assertStore(req, data.store);
  if (data.price > data.mrp) throw new ApiError(422, 'Price cannot exceed MRP');
  if (!(await ProductVariant.exists({ _id: data.variant })) || !(await Store.exists({ _id: data.store }))) throw new ApiError(422, 'Invalid store or variant');
  const doc = await Inventory.create(data);
  if (doc.stock) await StockMovement.create({ inventory: doc._id, type: 'adjustment', quantity: doc.stock, note: 'Opening stock', by: req.user._id });
  await audit(req, 'inventory.create', doc);
  ok(res, doc, 201);
}

export async function update(req, res) {
  const doc = await find(req);
  doc.set(pick(req.valid.body, ['mrp', 'price', 'lowStockAt', 'isAvailable']));
  if (doc.price > doc.mrp) throw new ApiError(422, 'Price cannot exceed MRP');
  await doc.save();
  await audit(req, 'inventory.update', doc, req.valid.body);
  ok(res, doc);
}

export async function adjust(req, res) {
  const { type, note } = req.valid.body;
  let { quantity } = req.valid.body;
  if (['wastage', 'damage'].includes(type)) quantity = -Math.abs(quantity);
  if (['purchase', 'return'].includes(type)) quantity = Math.abs(quantity);
  const current = await find(req);
  let doc;
  await mongoose.connection.transaction(async (session) => {
    doc = await Inventory.findOneAndUpdate(
      { _id: current._id, $expr: { $gte: [{ $add: ['$stock', quantity] }, '$reserved'] } },
      { $inc: { stock: quantity } }, { returnDocument: 'after', session },
    );
    if (!doc) throw new ApiError(409, 'Not enough free stock');
    await StockMovement.create([{ inventory: doc._id, type, quantity, note, by: req.user._id }], { session });
  });
  await audit(req, 'inventory.adjust', doc, { type, quantity });
  ok(res, doc);
}

export async function movements(req, res) {
  const doc = await find(req);
  ok(res, await StockMovement.find({ inventory: doc._id }).sort('-createdAt').limit(200).populate('by', 'name mobile').lean());
}

export async function get(req, res) {
  const doc = await find(req);
  await doc.populate([{ path: 'store' }, { path: 'variant', populate: 'product' }]);
  ok(res, doc);
}

export async function disable(req, res) {
  const doc = await find(req);
  doc.isAvailable = false;
  await doc.save();
  await audit(req, 'inventory.disable', doc);
  ok(res, doc);
}
