import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  product: ref('Product', true),
  label: { type: String, required: true },
  sku: { type: String, required: true, unique: true },
  unit: { type: String, enum: ['g', 'kg', 'ml', 'l', 'piece', 'bunch', 'pack'], required: true },
  quantity: { type: Number, required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ product: 1 });

export default mongoose.model('ProductVariant', schema);
