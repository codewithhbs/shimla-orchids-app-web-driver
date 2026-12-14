import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  product: ref('Product', true),
  label: { type: String, required: true },
  sku: { type: String, required: true, unique: true },
  unit: { type: String, enum: ['g', 'kg', 'ml', 'l', 'piece', 'bunch', 'pack'], required: true },
  quantity: { type: Number, required: true },
  isActive: { type: Boolean, default: true },
  // Bulk vendor units (Peti, 25 kg, custom). select:false so vendor rates never reach retail APIs
  vendorPacks: {
    select: false,
    default: undefined,
    type: [{
      label: { type: String, required: true, trim: true, maxlength: 40 },
      size: { type: Number, required: true, min: 1, validate: Number.isInteger }, // 1 unit = size × this variant (stock)
      price: { ...money, required: true, min: 100 },
      minQty: { type: Number, default: 1, min: 1, validate: Number.isInteger },
    }],
  },
}, { timestamps: true });
schema.index({ product: 1 });

export default mongoose.model('ProductVariant', schema);
