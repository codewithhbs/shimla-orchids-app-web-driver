import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  mobile: { type: String, required: true, unique: true },
  contactPerson: String,
  email: String,
  address: String,
  gstin: String,
  commissionPercent: { type: Number, default: 0, min: 0, max: 100 },
  isActive: { type: Boolean, default: true },
  approval: { type: String, enum: ['pending', 'approved', 'rejected'] }, // only for self-registered vendors
  selfRegistered: { type: Boolean, default: false },
  blocked: { type: Boolean, default: false }, // set by admin: no ordering at all
  bulkEnabled: { type: Boolean, default: false }, // can log in on the website and place bulk orders
  bulkDiscountPercent: { type: Number, default: 0, min: 0, max: 90 },
  minBulkOrder: money, // paise
  creditLimit: money, // paise, 0 = no credit
  creditDays: { type: Number, default: 15, min: 0, max: 180 }, // due this many days after delivery
  creditSeq: { type: Number, default: 0 }, // makes two parallel credit orders conflict
  createdBy: ref('User', true),
}, { timestamps: true });

export default mongoose.model('Vendor', schema);
