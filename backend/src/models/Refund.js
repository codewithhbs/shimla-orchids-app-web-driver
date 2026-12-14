import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  order: ref('Order', true),
  payment: ref('Payment'),
  user: ref('User', true),
  amount: { ...money, required: true },
  reason: String,
  // Empty = whole-order / custom amount refund
  items: [{ _id: false, variant: ref('ProductVariant', true), name: String, label: String, quantity: { type: Number, required: true, min: 1 }, amount: money }],
  destination: { type: String, enum: ['original', 'wallet', 'coupon'], default: 'original' },
  couponCode: String, // set when the refund was given as a coupon
  requestedBy: ref('User'),
  status: { type: String, enum: ['requested', 'approved', 'rejected', 'initiated', 'refunded'], default: 'requested' },
  gatewayRefundId: String,
  handledBy: ref('User'),
}, { timestamps: true });
schema.index({ order: 1 });

export default mongoose.model('Refund', schema);
