import mongoose from 'mongoose';
import { ref, point } from './_shared.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  vendor: ref('Vendor'),
  type: { type: String, enum: ['main', 'branch'], default: 'branch' },
  isDefault: { type: Boolean, default: false },
  mobile: String,
  manager: ref('User'),
  openTime: { type: String, default: '07:00' },
  closeTime: { type: String, default: '22:00' },
  address: String,
  location: point,
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ location: '2dsphere' });
schema.index({ isDefault: 1 }, { unique: true, partialFilterExpression: { isDefault: true } });

export default mongoose.model('Store', schema);
