import mongoose from 'mongoose';
import { seo } from './_seo.js';

const schema = new mongoose.Schema({
  path: { type: String, required: true, unique: true },
  seo: { type: seo, required: true },
}, { timestamps: true });

export default mongoose.model('SeoMeta', schema);
