import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  key: { type: String, required: true },
  group: { type: String, enum: ['general', 'contact', 'social', 'seo', 'order', 'delivery', 'payment', 'app'], required: true },
  value: { type: mongoose.Schema.Types.Mixed, required: true },
  store: { ...ref('Store'), default: null },
  isPublic: { type: Boolean, default: false },
  updatedBy: ref('User'),
}, { timestamps: true });
schema.index({ key: 1, store: 1 }, { unique: true });

export default mongoose.model('Setting', schema);
