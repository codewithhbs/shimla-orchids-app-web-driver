import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  user: { ...ref('User', true), unique: true },
  store: ref('Store'),
  vehicleType: String,
  vehicleNumber: String,
  licenseNumber: String,
  documents: [{ type: { type: String }, key: String }],
  isVerified: { type: Boolean, default: false },
  isOnline: { type: Boolean, default: false },
  createdBy: ref('User', true),
}, { timestamps: true });
schema.index({ store: 1, isOnline: 1 });

export default mongoose.model('DriverProfile', schema);
