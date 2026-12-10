import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Images only, up to 20 MB in (phone photos): services/images.js compresses them to ~50-300 KB before storage
export const IMAGE_MAX_MB = 20;
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMAGE_MAX_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'].includes(file.mimetype)
      ? cb(null, true)
      : cb(new ApiError(415, 'Only JPG, PNG, WebP or AVIF images')),
});

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.UPLOAD_MAX_MB * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) =>
    ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.mimetype)
      ? cb(null, true)
      : cb(new ApiError(415, 'File type not allowed')),
});
