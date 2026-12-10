import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  driver: ref('User', true),
  delivery: { ...ref('Delivery', true), unique: true },
  amount: { ...money, required: true },
  status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  paidAt: Date,
}, { timestamps: true });
schema.index({ driver: 1, createdAt: -1 });

export default mongoose.model('DriverEarning', schema);
