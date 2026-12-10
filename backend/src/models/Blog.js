import mongoose from 'mongoose';
import { ref } from './_shared.js';
import { seo } from './_seo.js';

const schema = new mongoose.Schema({
  title: { type: String, required: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  excerpt: String,
  content: { type: String, required: true },
  coverImage: String,
  category: ref('BlogCategory'),
  tags: [String],
  author: ref('User', true),
  products: [ref('Product')],
  views: { type: Number, default: 0 },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  publishedAt: Date,
  seo,
}, { timestamps: true });
schema.index({ status: 1, publishedAt: -1 });

export default mongoose.model('Blog', schema);
