import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  mobile: { type: String, required: true, unique: true, match: /^([6-9]\d{9}|deleted-[a-f\d]{24})$/ },
  type: { type: String, enum: ['customer', 'driver', 'staff'], default: 'customer', index: true },
  name: { type: String, trim: true },
  email: { type: String, trim: true, lowercase: true },
  avatar: String,
  gender: String,
  dob: Date,
  wishlist: [ref('Product')],
  walletBalance: { type: Number, default: 0, min: 0 }, // paise
  role: ref('Role'),
  stores: [ref('Store')], // staff branch access; empty = all branches
  passwordHash: { type: String, select: false }, // staff (admin) login only
  isActive: { type: Boolean, default: true },
  lastLoginAt: Date,
  deletedAt: Date,
  createdBy: ref('User'),
}, { timestamps: true });
schema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });

export default mongoose.model('User', schema);
