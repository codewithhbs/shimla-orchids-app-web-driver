import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  supplier: ref('Supplier', true),
  purchaseOrder: ref('PurchaseOrder'),
  amount: { ...money, required: true },
  mode: { type: String, enum: ['cash', 'upi', 'bank', 'cheque'], required: true },
  reference: String,
  paidAt: { type: Date, default: Date.now },
  createdBy: ref('User', true),
}, { timestamps: true });
schema.index({ supplier: 1, paidAt: -1 });

export default mongoose.model('SupplierPayment', schema);
