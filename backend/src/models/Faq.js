import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  question: { type: String, required: true },
  answer: { type: String, required: true },
  group: { type: String, default: 'general' },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('Faq', schema);
