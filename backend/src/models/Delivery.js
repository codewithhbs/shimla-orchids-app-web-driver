import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  order: { ...ref('Order', true), unique: true },
  store: ref('Store', true),
  driver: ref('User', true),
  assignedBy: ref('User', true),
  status: { type: String, enum: ['assigned', 'accepted', 'rejected', 'picked_up', 'arrived', 'delivered', 'failed'], default: 'assigned' },
  assignedAt: { type: Date, default: Date.now },
  pickedUpAt: Date, deliveredAt: Date,
  proofKey: String,
  route: [{ lat: Number, lng: Number, at: Date }],
  history: [{ driver: ref('User'), status: String, at: Date }],
}, { timestamps: true });
schema.index({ driver: 1, status: 1 });

export default mongoose.model('Delivery', schema);
