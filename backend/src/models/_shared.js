import mongoose from 'mongoose';

export const ref = (model, required = false) => ({ type: mongoose.Schema.Types.ObjectId, ref: model, required });

// integer paise
export const money = { type: Number, default: 0, min: 0, validate: Number.isInteger };

// GeoJSON: coordinates = [lng, lat]
export const point = new mongoose.Schema({
  type: { type: String, enum: ['Point'], default: 'Point' },
  coordinates: { type: [Number], required: true },
}, { _id: false });
