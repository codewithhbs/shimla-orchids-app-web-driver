// One-time: re-compress images that were uploaded before presets existed (products, categories).
// Banners are left alone: their preset crops to 12:5 and old banners may have another shape.
// Overwrites each file in place (same key, same URL), so nothing in the database changes.
// Dry run by default:   npm run images:optimize
// Apply changes:        npm run images:optimize -- --apply
import 'dotenv/config';
import mongoose from 'mongoose';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { Product, Category } from '../models/index.js';
import { getR2 } from '../config/r2.js';
import { processImage } from '../services/images.js';

const APPLY = process.argv.includes('--apply');
const kb = (n) => `${Math.round(n / 1024)} KB`;

await mongoose.connect(process.env.MONGO_URI);
const { client, cfg } = await getR2();
const base = String(cfg.publicUrl || '').replace(/\/$/, '');
if (!base || !cfg.publicBucket) throw new Error('R2 public bucket/url not configured');

const seen = new Set();
let before = 0;
let after = 0;
let count = 0;

async function optimize(url, preset) {
  // Only our own WebP uploads (format stays the same, so the URL and content type stay valid)
  if (!url?.startsWith(`${base}/`) || !url.endsWith('.webp') || seen.has(url)) return;
  seen.add(url);
  const key = url.slice(base.length + 1);
  try {
    const obj = await client.send(new GetObjectCommand({ Bucket: cfg.publicBucket, Key: key }));
    const input = Buffer.from(await obj.Body.transformToByteArray());
    const img = await processImage(input, preset);
    if (img.size >= input.length * 0.9) return; // already small
    before += input.length;
    after += img.size;
    count++;
    console.log(`${APPLY ? 'OK ' : 'DRY'} ${preset.padEnd(8)} ${kb(input.length).padStart(7)} -> ${kb(img.size).padStart(6)}  ${key}`);
    if (APPLY) {
      await client.send(new PutObjectCommand({ Bucket: cfg.publicBucket, Key: key, Body: img.buffer, ContentType: img.contentType, CacheControl: 'public, max-age=31536000, immutable' }));
    }
  } catch (err) {
    console.log('SKIP', key, err.message);
  }
}

for await (const p of Product.find({}).select('images').lean().cursor()) for (const u of p.images || []) await optimize(u, 'product');
for await (const c of Category.find({}).select('image').lean().cursor()) await optimize(c.image, 'category');

console.log(`\n${count} images ${APPLY ? 'compressed' : 'can be compressed'}: ${kb(before)} -> ${kb(after)}`);
if (!APPLY && count) console.log('Run again with --apply to save. Then press "Clear all cache" in admin.');
await mongoose.disconnect();
