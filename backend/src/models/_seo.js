import mongoose from 'mongoose';

export const seo = new mongoose.Schema({
  title: { type: String, maxlength: 70 },
  description: { type: String, maxlength: 170 },
  keywords: [String],
  canonicalUrl: String,
  ogTitle: String,
  ogDescription: String,
  ogImage: String,
  noIndex: { type: Boolean, default: false },
  noFollow: { type: Boolean, default: false },
  schemaJson: mongoose.Schema.Types.Mixed,
}, { _id: false });
