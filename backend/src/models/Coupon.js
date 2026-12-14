import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  type: { type: String, enum: ['flat', 'percent'], required: true },
  value: { type: Number, required: true, min: 0 },
  maxDiscount: money,
  minOrder: money,
  categories: [ref('Category')],
  stores: [ref('Store')],
  usageLimit: Number,
  perUserLimit: { type: Number, default: 1 },
  used: { type: Number, default: 0 },
  startsAt: Date,
  endsAt: Date,
  isActive: { type: Boolean, default: true },
  title: String, // shown in the app coupon list
  description: String,
  user: ref('User'), // set = only this customer can use it (refund coupons)
  isPublic: { type: Boolean, default: true }, // false = hidden code (still redeemable)
}, { timestamps: true });

export default mongoose.model('Coupon', schema);
