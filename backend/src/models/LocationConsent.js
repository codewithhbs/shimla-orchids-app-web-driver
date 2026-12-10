import mongoose from 'mongoose';
import { ref } from './_shared.js';

export const CONSENT_STATUS = ['granted', 'denied', 'blocked', 'skipped'];

// One row per app install. user is linked after login.
const event = new mongoose.Schema({
  status: { type: String, enum: CONSENT_STATUS, required: true },
  source: String,
  at: { type: Date, default: Date.now },
}, { _id: false });

const schema = new mongoose.Schema({
  deviceId: { type: String, required: true, unique: true, trim: true },
  user: { ...ref('User'), default: null, index: true },
  status: { type: String, enum: CONSENT_STATUS, required: true, index: true },
  precise: { type: Boolean, default: null }, // iOS/Android approximate vs precise
  source: { type: String, default: 'onboarding' }, // onboarding | select_location | settings | checkout
  platform: { type: String, enum: ['android', 'ios', 'web'] },
  appVersion: String,
  osVersion: String,
  deviceModel: String,
  lat: Number,
  lng: Number,
  pincode: String,
  area: String,
  city: String,
  grantedAt: Date,
  history: { type: [event], default: [] },
}, { timestamps: true });
schema.index({ updatedAt: -1 });
schema.index({ platform: 1, status: 1 });

export default mongoose.model('LocationConsent', schema);
