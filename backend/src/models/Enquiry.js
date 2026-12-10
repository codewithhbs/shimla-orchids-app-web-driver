import mongoose from 'mongoose';
import { ref } from './_shared.js';

// Website/app leads: contact form + delivery partner applications
export const ENQUIRY_TYPES = ['contact', 'partner'];
export const ENQUIRY_STATUS = ['new', 'contacted', 'converted', 'closed'];

const schema = new mongoose.Schema({
  type: { type: String, enum: ENQUIRY_TYPES, required: true },
  name: { type: String, required: true, trim: true },
  mobile: { type: String, required: true },
  email: String,
  subject: String,
  message: String,
  // partner
  city: String,
  pincode: String,
  vehicleType: String,
  hasLicense: Boolean,
  experience: String,
  availability: String,
  status: { type: String, enum: ENQUIRY_STATUS, default: 'new' },
  notes: String,
  user: ref('User'),
  source: { type: String, default: 'web' },
  ip: String,
  handledBy: ref('User'),
}, { timestamps: true });
schema.index({ type: 1, status: 1, createdAt: -1 });

export default mongoose.model('Enquiry', schema);
