import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  url: { type: String, required: true },
  alt: String,
  mimeType: String,
  size: Number, // bytes stored (after compression)
  originalSize: Number, // bytes uploaded
  width: Number,
  height: Number,
  preset: String,
  uploadedBy: ref('User', true),
}, { timestamps: true });

export default mongoose.model('Media', schema);
