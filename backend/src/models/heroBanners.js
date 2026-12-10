import mongoose from 'mongoose';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  // Banner copy
  badgeText: { type: String, trim: true },           // e.g. "FLAT 30% OFF", "FRESH HARVEST"
  title: { type: String, trim: true },
  colorTitle: { type: String, trim: true },          // Highlighted/colored portion of title
  subtitle: { type: String, trim: true },            // Short 1-line supporting text

  // Responsive media
  image: { type: String, required: true },           // Desktop banner (e.g. 1200x260)
  mobileImage: { type: String },                     // Optional mobile banner (e.g. 600x220)
  altText: { type: String, trim: true },

  // Visual theme & layout mode
  isImageOnly: { type: Boolean, default: false },    // true = hide text/button overlay (pre-designed graphic)
  bgColor: { type: String, default: '#1B4332' },     // Hex or CSS gradient fallback
  textColor: { type: String, default: '#FFFFFF' },
  accentColor: { type: String, default: '#D8F3DC' }, // Badge / colorTitle highlight

  // CTA & navigation
  linkType: {
    type: String,
    enum: ['none', 'url', 'category', 'product', 'store'],
    default: 'none',
  },
  category: ref('Category'),
  product: ref('Product'),
  store: ref('Store'),
  btnText: { type: String, trim: true },
  btnUrl: { type: String, trim: true },

  // Placement, ordering & scheduling
  placement: {
    type: String,
    enum: ['hero_slider', 'promo_strip'],
    default: 'hero_slider',
  },
  sortOrder: { type: Number, default: 0 },
  startsAt: Date,
  endsAt: Date,
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

schema.index({ isActive: 1, placement: 1, sortOrder: 1 });

export default mongoose.model('HeroBanner', schema);