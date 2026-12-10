import { Setting } from '../models/index.js';
import { redis } from '../config/redis.js';
import { publicAppConfig } from './appConfig.js';
import { getIntegration } from './integrations.js';

export const SITE_KEY = 'site.config';
const CACHE = 'cache:site-config';

// Everything the website shows that admin can change
export const SITE_DEFAULT = {
  brand: { name: 'Shimla Orchards', tagline: 'Eat Fresh, Stay Healthy', logo: '', logoDark: '', favicon: '', ogImage: '', appIcon: '' },
  contact: {
    phones: ['+91 90000 00000'], supportEmail: 'support@shimlaorchards.com', infoEmail: 'hello@shimlaorchards.com', careersEmail: '',
    whatsapp: '919000000000', address: 'Rohini, Delhi 110085', mapUrl: '', hours: '7:00 AM – 10:00 PM, all days',
  },
  social: { facebook: '', instagram: '', x: '', youtube: '', linkedin: '', whatsappChannel: '' },
  apps: { android: '', ios: '' },
  announcement: { enabled: true, text: 'Free delivery on orders above ₹499 🚚', link: '/products' },
  hero: {
    title: 'Fresh fruits & vegetables, straight from the orchards',
    subtitle: 'Hand-picked produce delivered to your doorstep in hours, not days.',
    image: '', ctaText: 'Shop now', ctaLink: '/products', secondaryText: 'Become a delivery partner', secondaryLink: '/delivery-partner',
  },
  stats: [
    { value: '50,000+', label: 'Happy customers', icon: 'users' },
    { value: '200+', label: 'Fresh products', icon: 'apple' },
    { value: '30 min', label: 'Average delivery', icon: 'truck' },
    { value: '4.8★', label: 'Customer rating', icon: 'star' },
  ],
  features: [
    { icon: 'leaf', title: 'Farm fresh', text: 'Sourced daily from trusted orchards and farms.' },
    { icon: 'truck', title: 'Fast delivery', text: 'Choose a slot that suits you, delivered on time.' },
    { icon: 'shield', title: 'Quality checked', text: 'Every item is checked before it leaves our store.' },
    { icon: 'wallet', title: 'Best prices', text: 'Fair prices, offers and no hidden charges.' },
  ],
  testimonials: [
    { name: 'Priya S.', text: 'Apples were crisp and fresh. Delivery was super quick!', rating: 5, avatar: '' },
    { name: 'Rahul K.', text: 'Best place to order vegetables online in Delhi.', rating: 5, avatar: '' },
  ],
  partner: {
    title: 'Deliver with Shimla Orchards',
    subtitle: 'Earn on your own schedule. Weekly payouts, fuel allowance and insurance.',
    image: '',
    earningsText: 'Earn up to ₹30,000 / month',
    benefits: [
      { icon: 'wallet', title: 'Weekly payouts', text: 'Earnings credited to your bank every week.' },
      { icon: 'clock', title: 'Flexible hours', text: 'Choose full-time or part-time slots.' },
      { icon: 'shield', title: 'Insurance', text: 'Accident insurance while on delivery.' },
      { icon: 'mappin', title: 'Deliver nearby', text: 'Orders close to your area only.' },
    ],
    steps: ['Fill the form', 'Document verification call', 'Short training', 'Start delivering'],
    requirements: ['Age 18+', 'Two-wheeler / cycle', 'Valid driving licence (for motor vehicles)', 'Android smartphone', 'Aadhaar & bank account'],
    vehicleTypes: ['Bike', 'Scooter', 'Electric scooter', 'Cycle'],
    cities: ['Delhi', 'Noida', 'Gurugram', 'Ghaziabad'],
    faq: [{ q: 'Is there any joining fee?', a: 'No. Joining is completely free.' }],
  },
  footer: { about: 'Shimla Orchards delivers fresh fruits and vegetables from orchards and farms to your home.', copyright: '' },
  seo: { title: 'Shimla Orchards – Fresh Fruits & Vegetables Delivery', description: 'Order fresh fruits and vegetables online. Fast delivery in Delhi NCR.', keywords: 'fresh fruits, vegetables, online grocery, delhi' },
};

const merge = (base, value = {}) => {
  const out = { ...base };
  for (const [k, v] of Object.entries(value || {})) {
    out[k] = base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && v && typeof v === 'object' && !Array.isArray(v) ? { ...base[k], ...v } : v;
  }
  return out;
};

export async function getSite() {
  const row = await Setting.findOne({ key: SITE_KEY, store: null }).lean();
  return merge(SITE_DEFAULT, row?.value);
}

export async function saveSite(value, userId) {
  const current = await getSite();
  const next = merge(current, value);
  await Setting.findOneAndUpdate({ key: SITE_KEY, store: null }, { value: next, group: 'general', isPublic: false, updatedBy: userId }, { upsert: true, runValidators: true });
  await clearSiteCache();
  return next;
}

export const clearSiteCache = () => redis.del(CACHE).catch(() => {});

// Website bootstrap: site + maps web key + location prompt + public settings
export async function publicSiteConfig() {
  const cached = await redis.get(CACHE).catch(() => null);
  if (cached) return JSON.parse(cached);
  const [site, app, settings] = await Promise.all([
    getSite(), publicAppConfig(),
    Setting.find({ isPublic: true, store: null }).select('key value').lean(),
  ]);
  const rzp = await getIntegration('razorpay').catch(() => ({}));
  const data = {
    ...site,
    maps: app.maps,
    location: app.onboarding.location,
    razorpayEnabled: Boolean(rzp.enabled !== false && rzp.keyId && rzp.keySecret),
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
  };
  await redis.set(CACHE, JSON.stringify(data), 'EX', 120).catch(() => {});
  return data;
}
