import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  user: ref('User', true),
  order: ref('Order'),
  refund: ref('Refund'), // chat opened by a refund request
  subject: { type: String, required: true },
  status: { type: String, enum: ['open', 'in_progress', 'closed'], default: 'open' },
  messages: [{
    sender: ref('User'), text: String, image: String,
    replyTo: mongoose.Schema.Types.ObjectId, // id of the message being replied to
    at: { type: Date, default: Date.now },
  }],
}, { timestamps: true });
schema.index({ user: 1, status: 1 });

export default mongoose.model('SupportTicket', schema);
