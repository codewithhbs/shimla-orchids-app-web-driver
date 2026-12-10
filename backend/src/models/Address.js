import mongoose from 'mongoose';
import { ref, point } from './_shared.js';

const schema = new mongoose.Schema({
  user: ref('User', true),
  label: { type: String, default: 'Home' },
  name: String,
  mobile: String,
  line1: String,
  landmark: String,
  city: String,
  state: String,
  pincode: String,
  location: point,
  serviceArea: ref('ServiceArea'),
  isDefault: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ user: 1 });
schema.index({ location: '2dsphere' });

export default mongoose.model('Address', schema);
