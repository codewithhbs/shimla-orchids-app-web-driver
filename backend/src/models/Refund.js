import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  order: ref('Order', true),
  payment: ref('Payment'),
  user: ref('User', true),
  amount: { ...money, required: true },
  reason: String,
  status: { type: String, enum: ['requested', 'approved', 'rejected', 'initiated', 'refunded'], default: 'requested' },
  gatewayRefundId: String,
  handledBy: ref('User'),
}, { timestamps: true });
schema.index({ order: 1 });

export default mongoose.model('Refund', schema);
