import sharp from 'sharp';
import { ApiError } from '../utils/ApiError.js';

// Every uploaded image is resized + compressed here before it is stored (R2), so apps and the website
// only ever download small files. Admin sends `preset` with the upload; each preset matches how the
// image is shown. `width × height` is also the size admins are told to upload (admin/src/lib/imagePresets.js).
//  fit "cover"  = cropped to exactly that box (centre)      fit "inside" = scaled down, never cropped
export const IMAGE_PRESETS = {
  product: { width: 1000, height: 1000, fit: 'inside', quality: 78, label: 'Product photo' },
  category: { width: 400, height: 400, fit: 'inside', quality: 80, label: 'Category image' },
  banner: { width: 1200, height: 500, fit: 'cover', quality: 78, label: 'App / website banner' },
  hero: { width: 1200, height: 900, fit: 'inside', quality: 78, label: 'Website hero image' },
  blog: { width: 1200, height: 630, fit: 'cover', quality: 78, label: 'Blog / page cover' },
  og: { width: 1200, height: 630, fit: 'cover', quality: 82, format: 'jpeg', label: 'Share image' }, // WhatsApp/Facebook previews want JPEG
  logo: { width: 600, height: 200, fit: 'inside', quality: 90, alpha: true, label: 'Logo' },
  favicon: { width: 64, height: 64, fit: 'cover', format: 'png', alpha: true, label: 'Favicon' },
  appIcon: { width: 512, height: 512, fit: 'cover', format: 'png', alpha: true, label: 'App icon' },
  slide: { width: 800, height: 800, fit: 'inside', quality: 80, alpha: true, label: 'Onboarding illustration' },
  splash: { width: 1080, height: 1920, fit: 'inside', quality: 78, label: 'Splash background' },
  splashLogo: { width: 512, height: 512, fit: 'inside', quality: 90, alpha: true, label: 'Splash logo' },
  card: { width: 800, height: 600, fit: 'inside', quality: 78, label: 'Section image' },
  avatar: { width: 400, height: 400, fit: 'cover', quality: 80, label: 'Profile photo' },
  proof: { width: 1200, height: 1200, fit: 'inside', quality: 72, format: 'jpeg', label: 'Delivery proof' },
  general: { width: 1600, height: 1600, fit: 'inside', quality: 80, label: 'Image' },
};

const TYPES = { webp: 'image/webp', jpeg: 'image/jpeg', png: 'image/png' };

// Returns { buffer, ext, contentType, width, height, size, originalSize, original: {width,height}, warning }
export async function processImage(input, presetName = 'general') {
  const p = IMAGE_PRESETS[presetName] || IMAGE_PRESETS.general;
  let meta;
  try {
    meta = await sharp(input, { failOn: 'error' }).metadata();
  } catch {
    throw new ApiError(422, 'This file is not a valid image');
  }
  // EXIF rotation decides the real width/height
  const swap = meta.orientation >= 5;
  const original = { width: swap ? meta.height : meta.width, height: swap ? meta.width : meta.height };

  let img = sharp(input, { failOn: 'error', limitInputPixels: 50e6 })
    .rotate() // apply EXIF orientation, then all metadata (GPS, camera) is dropped
    .resize({ width: p.width, height: p.height, fit: p.fit, position: 'attention', withoutEnlargement: true });
  if (!p.alpha) img = img.flatten({ background: '#ffffff' }); // transparent PNGs get a white bg instead of black

  const format = p.format || 'webp';
  if (format === 'jpeg') img = img.jpeg({ quality: p.quality, mozjpeg: true, progressive: true });
  else if (format === 'png') img = img.png({ compressionLevel: 9, palette: true, quality: 90, effort: 8 });
  else img = img.webp({ quality: p.quality, alphaQuality: 90, effort: 5, smartSubsample: true });

  const { data, info } = await img.toBuffer({ resolveWithObject: true });

  // Small sources are kept as is (never upscaled) but the admin is told it may look soft
  const minW = Math.round(p.width * 0.6);
  const minH = p.fit === 'cover' ? Math.round(p.height * 0.6) : 0;
  const warning = original.width < minW || (minH && original.height < minH)
    ? `Image is ${original.width}×${original.height}px; recommended ${p.width}×${p.height}px, it may look blurry.`
    : null;

  return {
    buffer: data, ext: format === 'jpeg' ? 'jpg' : format, contentType: TYPES[format],
    width: info.width, height: info.height, size: data.length, originalSize: input.length, original, warning, preset: presetName in IMAGE_PRESETS ? presetName : 'general',
  };
}
