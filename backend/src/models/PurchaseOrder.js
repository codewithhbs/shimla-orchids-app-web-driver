import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  number: { type: String, required: true, unique: true },
  supplier: ref('Supplier', true),
  store: ref('Store', true),
  items: [{ variant: ref('ProductVariant', true), quantity: { type: Number, required: true, min: 1 }, received: { type: Number, default: 0 }, purchasePrice: money }],
  total: money,
  status: { type: String, enum: ['draft', 'ordered', 'partial', 'received', 'cancelled'], default: 'draft' },
  expectedAt: Date,
  createdBy: ref('User', true),
}, { timestamps: true });
schema.index({ supplier: 1, createdAt: -1 });

export default mongoose.model('PurchaseOrder', schema);
