import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

const schema = new mongoose.Schema({
  store: ref('Store', true),
  name: { type: String, required: true },
  pincodes: [String],
  polygon: { type: new mongoose.Schema({ type: { type: String, enum: ['Polygon'], required: true }, coordinates: { type: [[[Number]]], required: true } }, { _id: false }) },
  deliveryCharge: money,
  freeDeliveryAbove: money,
  minOrder: money,
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ pincodes: 1 });
schema.index({ polygon: '2dsphere' });

export default mongoose.model('ServiceArea', schema);
