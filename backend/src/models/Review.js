import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  user: ref('User', true),
  order: ref('Order', true),
  product: ref('Product'),
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: String,
}, { timestamps: true });
schema.index({ user: 1, order: 1, product: 1 }, { unique: true });

export default mongoose.model('Review', schema);
