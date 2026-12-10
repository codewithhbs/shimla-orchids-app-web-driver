import mongoose from 'mongoose';
import { ref } from './_shared.js';

// Intro slides shown before login (customer app)
const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 80 },
  subtitle: { type: String, trim: true, maxlength: 200 },
  image: { type: String, required: true },
  buttonText: { type: String, trim: true, default: 'Next', maxlength: 30 },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  updatedBy: ref('User'),
}, { timestamps: true });
schema.index({ isActive: 1, sortOrder: 1 });

export default mongoose.model('OnboardingSlide', schema);
