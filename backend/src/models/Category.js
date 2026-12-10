import mongoose from 'mongoose';
import { seo } from './_seo.js';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  parent: ref('Category'),
  image: String,
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  seo,
}, { timestamps: true });
schema.index({ parent: 1, sortOrder: 1 });

export default mongoose.model('Category', schema);
