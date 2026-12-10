import { Setting, OnboardingSlide } from '../models/index.js';
import { redis } from '../config/redis.js';
import { logger } from '../config/logger.js';

export const MAPS_KEY = 'maps.google';
export const ONBOARDING_KEY = 'onboarding.config';
const CACHE = 'cache:app-config';

export const MAPS_DEFAULT = {
  enabled: true,
  androidKey: '', iosKey: '', webKey: '', serverKey: '',
  defaultLat: 28.7041, defaultLng: 77.1025, defaultZoom: 14,
  country: 'in', language: 'en',
};

export const ONBOARDING_DEFAULT = {
  enabled: true,
  showSkip: true,
  splash: { logo: '', image: '', tagline: 'Eat Fresh Stay Healthy', loadingText: 'Loading Freshness...' },
  location: {
    enabled: true,
    required: false, // true = hide "Not Now"
    title: 'Allow Location Access',
    subtitle: 'Find the best local products near you',
    note: 'We need your location to deliver fresh products in your area.',
    image: '',
    allowText: 'Allow Location',
    skipText: 'Not Now',
  },
};

const merge = (base, value) => {
  const out = { ...base, ...(value || {}) };
  for (const k of Object.keys(base)) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = { ...base[k], ...(value?.[k] || {}) };
  }
  return out;
};

export async function getSetting(key, base) {
  const row = await Setting.findOne({ key, store: null }).lean();
  return merge(base, row?.value);
}

export async function saveSetting(key, value, userId) {
  const doc = await Setting.findOneAndUpdate(
    { key, store: null },
    { value, group: 'app', isPublic: false, updatedBy: userId },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
  await clearAppConfigCache();
  return doc;
}

export const getMaps = () => getSetting(MAPS_KEY, MAPS_DEFAULT);
export const getOnboarding = () => getSetting(ONBOARDING_KEY, ONBOARDING_DEFAULT);

export async function clearAppConfigCache() {
  await redis.del(CACHE, 'cache:site-config').catch((err) => logger.error({ err }, 'Cache clear failed'));
}

// Public config for customer app. Server key never leaves backend.
export async function publicAppConfig() {
  const cached = await redis.get(CACHE).catch(() => null);
  if (cached) return JSON.parse(cached);
  const [maps, onboarding, slides, minVersion] = await Promise.all([
    getMaps(), getOnboarding(),
    OnboardingSlide.find({ isActive: true }).sort('sortOrder createdAt').select('title subtitle image buttonText sortOrder').lean(),
    Setting.findOne({ key: 'min_app_version', store: null }).lean(),
  ]);
  const data = {
    onboarding: { ...onboarding, slides: onboarding.enabled ? slides : [] },
    maps: maps.enabled ? {
      enabled: true, androidKey: maps.androidKey, iosKey: maps.iosKey, webKey: maps.webKey,
      defaultCenter: { lat: maps.defaultLat, lng: maps.defaultLng }, defaultZoom: maps.defaultZoom,
      country: maps.country, language: maps.language,
    } : { enabled: false },
    minAppVersion: minVersion?.value || '1.0.0',
  };
  await redis.set(CACHE, JSON.stringify(data), 'EX', 300).catch(() => {});
  return data;
}

export { simplify } from './maps.js';
