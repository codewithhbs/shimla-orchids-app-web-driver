import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  inventory: ref('Inventory', true),
  type: { type: String, enum: ['purchase', 'sale', 'return', 'wastage', 'damage', 'adjustment'], required: true },
  quantity: { type: Number, required: true },
  order: ref('Order'),
  purchaseOrder: ref('PurchaseOrder'),
  note: String,
  by: ref('User'),
}, { timestamps: true });
schema.index({ inventory: 1, createdAt: -1 });

export default mongoose.model('StockMovement', schema);
