import { Setting } from '../models/index.js';
import { redis } from '../config/redis.js';
import { saveSetting } from './appConfig.js';
import { onCacheFlush } from './cache.js';

export const MAINTENANCE_KEY = 'app.maintenance';
const CACHE = 'cache:maintenance';
const APP = { enabled: false, title: 'We’ll be back soon', message: 'The app is under maintenance. Please check back shortly.', until: null };
export const MAINTENANCE_DEFAULT = { customer: { ...APP }, driver: { ...APP } };

// Read on every customer/driver request, so: 5 s in-process memo -> redis -> mongo
let memo = { at: 0, value: null };
onCacheFlush(() => { memo = { at: 0, value: null }; });

export async function getMaintenance() {
  if (memo.value && Date.now() - memo.at < 5000) return memo.value;
  let value = await redis.get(CACHE).then((v) => (v ? JSON.parse(v) : null)).catch(() => null);
  if (!value) {
    const row = await Setting.findOne({ key: MAINTENANCE_KEY, store: null }).lean();
    value = { customer: { ...APP, ...row?.value?.customer }, driver: { ...APP, ...row?.value?.driver } };
    await redis.set(CACHE, JSON.stringify(value), 'EX', 60).catch(() => {});
  }
  memo = { at: Date.now(), value };
  return value;
}

// "until" is informational (shown as ETA); admin switches maintenance off manually
export const appStatus = async (app) => {
  const m = (await getMaintenance())[app];
  return { maintenance: Boolean(m.enabled), title: m.title, message: m.message, until: m.until };
};

export async function saveMaintenance(value, userId) {
  const doc = await saveSetting(MAINTENANCE_KEY, value, userId);
  memo = { at: 0, value: null };
  await redis.del(CACHE).catch(() => {});
  return doc;
}
