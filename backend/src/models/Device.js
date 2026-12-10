import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  user: ref('User', true),
  token: { type: String, required: true, unique: true },
  platform: { type: String, enum: ['android', 'ios', 'web'] },
  app: { type: String, enum: ['customer', 'driver', 'admin'], required: true },
}, { timestamps: true });
schema.index({ user: 1, app: 1 });

export default mongoose.model('Device', schema);
