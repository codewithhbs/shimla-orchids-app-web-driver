import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  from: { type: String, required: true, unique: true },
  to: { type: String, required: true },
  code: { type: Number, enum: [301, 302], default: 301 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('Redirect', schema);
