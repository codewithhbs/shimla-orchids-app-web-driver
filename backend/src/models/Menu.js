import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  location: { type: String, enum: ['header', 'footer', 'app'], required: true, unique: true },
  items: [{ label: { type: String, required: true }, url: { type: String, required: true }, sortOrder: Number }],
}, { timestamps: true });

export default mongoose.model('Menu', schema);
