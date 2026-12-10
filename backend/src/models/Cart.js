import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  user: { ...ref('User', true), unique: true },
  store: ref('Store', true),
  items: [{ variant: ref('ProductVariant', true), quantity: { type: Number, required: true, min: 1 } }],
  coupon: ref('Coupon'),
  // Abandoned-cart reminders sent since the cart last changed (reset on every change)
  reminders: { type: Number, default: 0 },
  remindedAt: Date,
}, { timestamps: true });
schema.index({ reminders: 1, updatedAt: 1 });

export default mongoose.model('Cart', schema);
