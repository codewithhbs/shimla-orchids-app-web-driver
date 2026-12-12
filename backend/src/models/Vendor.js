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
  bulkEnabled: { type: Boolean, default: false }, // can log in on the website and place bulk orders
  bulkDiscountPercent: { type: Number, default: 0, min: 0, max: 90 },
  minBulkOrder: money, // paise
  createdBy: ref('User', true),
}, { timestamps: true });

export default mongoose.model('Vendor', schema);
