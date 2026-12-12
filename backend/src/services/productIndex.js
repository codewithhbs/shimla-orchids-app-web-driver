import { Product } from '../models/index.js';
import { rank, toDoc } from './search.js';

const TTL = 60_000; // product edits show up in search within a minute
let cache = null;
let loadedAt = 0;

async function docs() {
  if (!cache || Date.now() - loadedAt > TTL) {
    const rows = await Product.find({ isActive: true }).select('name tags badges shortDescription category').populate('category', 'name').lean();
    cache = rows.map(toDoc);
    loadedAt = Date.now();
  }
  return cache;
}

// Product ids, best match first
export async function searchProductIds(q) {
  return rank(q, await docs()).map((r) => r.id);
}
