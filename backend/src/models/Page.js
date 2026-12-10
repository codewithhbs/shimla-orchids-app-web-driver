import mongoose from 'mongoose';
import { ref } from './_shared.js';
import { seo } from './_seo.js';

const schema = new mongoose.Schema({
  title: { type: String, required: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  content: String,
  sections: [{ type: { type: String, required: true }, data: mongoose.Schema.Types.Mixed, sortOrder: Number }],
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  publishedAt: Date,
  seo,
  showInFooter: { type: Boolean, default: false },
  updatedBy: ref('User'),
}, { timestamps: true });

export default mongoose.model('Page', schema);
