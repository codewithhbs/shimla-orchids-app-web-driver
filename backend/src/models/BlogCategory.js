import mongoose from 'mongoose';
import { seo } from './_seo.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  isActive: { type: Boolean, default: true },
  seo,
}, { timestamps: true });

export default mongoose.model('BlogCategory', schema);
