import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  mobile: { type: String, required: true, unique: true },
  contactPerson: String,
  email: String,
  address: String,
  gstin: String,
  products: [{ variant: ref('ProductVariant', true), purchasePrice: money }],
  balanceDue: money,
  isActive: { type: Boolean, default: true },
  createdBy: ref('User', true),
}, { timestamps: true });

export default mongoose.model('Supplier', schema);
