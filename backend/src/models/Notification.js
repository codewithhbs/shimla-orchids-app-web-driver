import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  user: ref('User', true),
  order: ref('Order'),
  type: String,
  title: { type: String, required: true },
  body: String,
  link: String, // in-app path the notification opens, e.g. /product/apple or /support/<id>
  image: String,
  readAt: Date,
  job: { type: String, index: { sparse: true } }, // BullMQ job that created it (retries never duplicate)
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });

export default mongoose.model('Notification', schema);
