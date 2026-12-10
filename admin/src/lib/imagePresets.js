// Upload guide shown under every image field. Must match backend/src/services/images.js IMAGE_PRESETS
// (the server resizes + compresses to these sizes, so uploading this size gives the sharpest result).
export const IMAGE_PRESETS = {
  product: { size: '1000 × 1000', ratio: '1:1 square', tip: 'Product centred on a plain white background', aspect: 'aspect-square' },
  category: { size: '400 × 400', ratio: '1:1 square', tip: 'Transparent PNG or plain background', aspect: 'aspect-square' },
  banner: { size: '1200 × 500', ratio: '12:5 wide', tip: 'Keep text in the middle, edges may be cropped', aspect: 'aspect-[12/5]' },
  hero: { size: '1200 × 900', ratio: '4:3', tip: 'Shown on the right of the website first section', aspect: 'aspect-[4/3]' },
  blog: { size: '1200 × 630', ratio: '1.9:1 wide', tip: 'Also used when the article is shared', aspect: 'aspect-[1200/630]' },
  og: { size: '1200 × 630', ratio: '1.9:1 wide', tip: 'Shown on WhatsApp / Facebook link previews', aspect: 'aspect-[1200/630]' },
  logo: { size: '600 × 200', ratio: '3:1', tip: 'Transparent PNG, no extra empty space', aspect: 'aspect-[3/1]' },
  favicon: { size: '64 × 64', ratio: '1:1 square', tip: 'Simple icon, readable when tiny', aspect: 'aspect-square max-w-32' },
  appIcon: { size: '512 × 512', ratio: '1:1 square', tip: 'Square icon, no rounded corners', aspect: 'aspect-square max-w-32' },
  slide: { size: '800 × 800', ratio: '1:1 square', tip: 'Transparent PNG illustration (shown in a circle)', aspect: 'aspect-square' },
  splash: { size: '1080 × 1920', ratio: '9:16 portrait', tip: 'Full phone screen background', aspect: 'aspect-[9/16] max-w-40' },
  splashLogo: { size: '512 × 512', ratio: '1:1 square', tip: 'Transparent PNG', aspect: 'aspect-square' },
  card: { size: '800 × 600', ratio: '4:3', tip: '', aspect: 'aspect-[4/3]' },
  avatar: { size: '400 × 400', ratio: '1:1 square', tip: 'Face centred', aspect: 'aspect-square max-w-28' },
  general: { size: '1600 px wide max', ratio: 'any', tip: '', aspect: 'aspect-[4/3]' },
};

export const kb = (bytes = 0) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
