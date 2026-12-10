import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  user: ref('User', true),
  order: ref('Order'),
  subject: { type: String, required: true },
  status: { type: String, enum: ['open', 'in_progress', 'closed'], default: 'open' },
  messages: [{ sender: ref('User'), text: String, at: { type: Date, default: Date.now } }],
}, { timestamps: true });
schema.index({ user: 1, status: 1 });

export default mongoose.model('SupportTicket', schema);
