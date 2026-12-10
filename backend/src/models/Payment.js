import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  order: ref('Order', true),
  user: ref('User', true),
  method: { type: String, enum: ['online', 'cod', 'wallet'], required: true },
  amount: { ...money, required: true },
  status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created' },
  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: { type: String },
  collectedBy: ref('User'),
}, { timestamps: true });
schema.index({ order: 1 });
schema.index({ razorpayPaymentId: 1 }, { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: 'string' } } });

export default mongoose.model('Payment', schema);
