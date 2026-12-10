import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  store: ref('Store', true),
  variant: ref('ProductVariant', true),
  mrp: { ...money, required: true },
  price: { ...money, required: true },
  stock: { type: Number, default: 0, min: 0 },
  reserved: { type: Number, default: 0, min: 0 },
  lowStockAt: { type: Number, default: 5 },
  isAvailable: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ store: 1, variant: 1 }, { unique: true });

export default mongoose.model('Inventory', schema);
