import mongoose from 'mongoose';
import { seo } from './_seo.js';
import { ref } from './_shared.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  sku: { type: String, trim: true, sparse: true, unique: true },

  category: ref('Category', true),
  subCategory: ref('Category'),              // Matches your parent/child Category setup
  vendor: ref('Vendor'),

  shortDescription: { type: String, trim: true }, // 1-liner for cards/search
  description: String,
  images: [String],
  tags: [{ type: String, trim: true, lowercase: true }], // e.g. ['seasonal', 'organic', 'shimla']

  // Labels shown on the product card: 'New Arrival', 'Imported' …
  badges: {
    type: [{ type: String, trim: true, maxlength: 24 }],
    validate: [(v) => v.length <= 3, 'Maximum 3 badges'],
  },

  // Fresh produce metadata
  origin: { type: String, trim: true },      // e.g. "Shimla, HP"
  shelfLife: { type: String, trim: true },   // e.g. "4-5 days"
  storageTip: { type: String, trim: true },  // e.g. "Store in a cool, dry place"
  isOrganic: { type: Boolean, default: false },
  isPerishable: { type: Boolean, default: true },
  returnable: { type: Boolean, default: false },

  // Merchandising & limits
  badge: { type: String, trim: true },       // e.g. "Bestseller", "Fresh Harvest"
  isFeatured: { type: Boolean, default: false },
  sortOrder: { type: Number, default: 0 },
  maxOrderQty: { type: Number, default: 0 }, // 0 = unlimited; prevents bulk hoarding on deals

  // Cached ratings (avoids heavy aggregation on listing pages)
  ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
  ratingCount: { type: Number, default: 0 },

  attributes: { type: Map, of: mongoose.Schema.Types.Mixed },
  hsnCode: { type: String, match: /^\d{2,8}$/ },
  taxPercent: { type: Number, default: 0, min: 0, max: 40 },
  isActive: { type: Boolean, default: true },
  seo,
}, { timestamps: true });

schema.index({ category: 1, isActive: 1, sortOrder: 1 });
schema.index({ isFeatured: 1, isActive: 1 });
schema.index({ tags: 1, isActive: 1 });
schema.index(
  { name: 'text', tags: 'text', shortDescription: 'text' },
  { weights: { name: 10, tags: 5, shortDescription: 2 } }
);

export default mongoose.model('Product', schema);