import { randomUUID } from 'node:crypto';
import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getR2 } from '../../config/r2.js';
import { Media } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit } from './_helpers.js';
import { processImage, IMAGE_PRESETS } from '../../services/images.js';

const base = crud(Media, { fields: ['alt'], search: ['alt', 'key'], populate: 'uploadedBy' });

export const media = {
  list: base.list,
  get: base.get,
  update: base.update,
  // multipart: file + optional preset (product, banner, logo... see services/images.js) + alt
  upload: async (req, res) => {
    if (!req.file?.mimetype.startsWith('image/')) throw new ApiError(422, 'Image file required (field: file)');
    const { cfg, client } = await getR2();
    if (!cfg.publicBucket || !cfg.publicUrl) throw new ApiError(503, 'Cloudflare R2 not configured (Admin → Integrations)');
    const img = await processImage(req.file.buffer, req.body?.preset);
    const key = `uploads/${new Date().getFullYear()}/${img.preset}/${randomUUID()}.${img.ext}`;
    // File names never change, so phones/browsers/CDN may cache them forever
    await client.send(new PutObjectCommand({ Bucket: cfg.publicBucket, Key: key, Body: img.buffer, ContentType: img.contentType, CacheControl: 'public, max-age=31536000, immutable' }));
    const doc = await Media.create({
      key, url: `${cfg.publicUrl.replace(/\/$/, '')}/${key}`, alt: req.body?.alt, mimeType: img.contentType,
      size: img.size, originalSize: img.originalSize, width: img.width, height: img.height, preset: img.preset, uploadedBy: req.user._id,
    });
    await audit(req, 'media.upload', doc);
    ok(res, { ...doc.toObject(), warning: img.warning }, 201);
  },
  presets: async (req, res) => ok(res, IMAGE_PRESETS),
  remove: async (req, res) => {
    const doc = await Media.findById(req.params.id);
    if (!doc) throw new ApiError(404, 'Media not found');
    const { client, cfg } = await getR2();
    await client.send(new DeleteObjectCommand({ Bucket: cfg.publicBucket, Key: doc.key }));
    await doc.deleteOne();
    await audit(req, 'media.delete', doc);
    ok(res, { id: doc._id });
  },
};
