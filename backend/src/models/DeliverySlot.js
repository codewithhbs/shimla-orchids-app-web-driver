import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  store: ref('Store', true),
  date: { type: String, required: true },
  start: { type: String, required: true },
  end: { type: String, required: true },
  capacity: { type: Number, default: 20, min: 0 },
  booked: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ store: 1, date: 1, start: 1 }, { unique: true });

export default mongoose.model('DeliverySlot', schema);
