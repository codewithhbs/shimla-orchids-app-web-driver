import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  title: String,
  image: { type: String, required: true },
  category: ref('Category'),
  product: ref('Product'),
  store: ref('Store'),
  sortOrder: { type: Number, default: 0 },
  startsAt: Date, endsAt: Date,
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('Banner', schema);
