import { z } from 'zod';
import { OnboardingSlide, LocationConsent, User } from '../../models/index.js';
import { CONSENT_STATUS } from '../../models/LocationConsent.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit, dateRange, escapeRegex } from './_helpers.js';
import {
  MAPS_KEY, ONBOARDING_KEY, getMaps, getOnboarding, saveSetting, clearAppConfigCache,
} from '../../services/appConfig.js';
import { testAll } from '../../services/maps.js';
import { redis } from '../../config/redis.js';
import { getMaintenance, saveMaintenance } from '../../services/maintenance.js';
import { getIO } from '../../sockets/index.js';
import { clearAllCaches, cacheStats } from '../../services/cache.js';
import { queues } from '../../queues/index.js';

const id = z.string().regex(/^[a-f\d]{24}$/i);
const text = (max) => z.string().trim().max(max);

/* ---------- Onboarding slides ---------- */

const slideFields = {
  title: text(80).min(1),
  subtitle: text(200),
  image: z.string().trim().min(1, 'Image required').max(500),
  buttonText: text(30),
  sortOrder: z.coerce.number().int(),
  isActive: z.boolean(),
};
export const slideSchema = z.object(slideFields).partial().required({ title: true, image: true });
export const slideUpdateSchema = z.object(slideFields).partial();

const base = crud(OnboardingSlide, {
  fields: ['title', 'subtitle', 'image', 'buttonText', 'sortOrder', 'isActive'],
  search: ['title'], sort: 'sortOrder createdAt',
  beforeSave: async (doc, req) => { doc.updatedBy = req.user._id; },
});

const after = (fn) => async (req, res) => {
  // run handler, then drop public cache
  await fn(req, res);
  await clearAppConfigCache();
};

export const slides = {
  list: async (req, res) => ok(res, await OnboardingSlide.find().sort('sortOrder createdAt').lean()),
  get: base.get,
  create: after(async (req, res) => {
    const count = await OnboardingSlide.countDocuments();
    if (count >= 10) throw new ApiError(422, 'Max 10 slides');
    const doc = await OnboardingSlide.create({ sortOrder: count, buttonText: 'Next', ...req.valid.body, updatedBy: req.user._id });
    await audit(req, 'onboarding.create', doc);
    ok(res, doc, 201);
  }),
  update: after(async (req, res) => {
    req.body = req.valid.body;
    await base.update(req, res);
  }),
  remove: after(async (req, res) => {
    const doc = await OnboardingSlide.findById(req.params.id);
    if (!doc) throw new ApiError(404, 'Slide not found');
    await doc.deleteOne();
    await audit(req, 'onboarding.delete', doc);
    ok(res, { id: doc._id });
  }),
  reorder: after(async (req, res) => {
    const { ids } = req.valid.body;
    await OnboardingSlide.bulkWrite(ids.map((_id, i) => ({ updateOne: { filter: { _id }, update: { sortOrder: i } } })));
    await audit(req, 'onboarding.reorder', null, { ids });
    ok(res, await OnboardingSlide.find().sort('sortOrder createdAt').lean());
  }),
};
export const reorderSchema = z.object({ ids: z.array(id).min(1).max(10) });

/* ---------- Onboarding config (splash + location screen) ---------- */

export const onboardingSchema = z.object({
  enabled: z.boolean(),
  showSkip: z.boolean(),
  splash: z.object({
    logo: text(500).optional().default(''), image: text(500).optional().default(''),
    tagline: text(60).optional().default(''), loadingText: text(40).optional().default(''),
  }),
  location: z.object({
    enabled: z.boolean(), required: z.boolean(),
    title: text(60).min(1), subtitle: text(160).optional().default(''), note: text(200).optional().default(''),
    image: text(500).optional().default(''),
    allowText: text(30).min(1), skipText: text(30).min(1),
  }),
});

export const onboarding = {
  get: async (req, res) => ok(res, await getOnboarding()),
  save: async (req, res) => {
    const doc = await saveSetting(ONBOARDING_KEY, req.valid.body, req.user._id);
    await audit(req, 'onboarding.config', doc, req.valid.body);
    ok(res, doc.value);
  },
};

/* ---------- Google Maps keys ---------- */

const mask = (k) => (k ? `${k.slice(0, 6)}${'•'.repeat(Math.max(k.length - 10, 4))}${k.slice(-4)}` : '');
const keyRule = z.string().trim().max(100).regex(/^[A-Za-z0-9_-]*$/, 'Invalid key');

export const mapsSchema = z.object({
  enabled: z.boolean(),
  androidKey: keyRule.optional().default(''),
  iosKey: keyRule.optional().default(''),
  webKey: keyRule.optional().default(''),
  serverKey: keyRule.optional(), // blank/undefined = keep existing
  clearServerKey: z.boolean().optional(),
  defaultLat: z.coerce.number().min(-90).max(90),
  defaultLng: z.coerce.number().min(-180).max(180),
  defaultZoom: z.coerce.number().int().min(1).max(21),
  country: z.string().trim().toLowerCase().regex(/^([a-z]{2})?$/).default('in'),
  language: z.string().trim().max(10).default('en'),
});

const view = (m) => ({ ...m, serverKey: mask(m.serverKey), hasServerKey: Boolean(m.serverKey) });

export const maps = {
  get: async (req, res) => ok(res, view(await getMaps())),
  save: async (req, res) => {
    const current = await getMaps();
    const { serverKey, clearServerKey, ...rest } = req.valid.body;
    const value = { ...rest, serverKey: clearServerKey ? '' : (serverKey || current.serverKey) };
    const doc = await saveSetting(MAPS_KEY, value, req.user._id);
    await audit(req, 'maps.save', doc, { ...value, serverKey: value.serverKey ? 'set' : '' });
    ok(res, view(doc.value));
  },
  // Calls Geocoding API with server key
  test: async (req, res) => {
    // fresh results, skip cache
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', 'maps:*', 'COUNT', 500).catch(() => ['0', []]);
      if (keys.length) await redis.del(...keys).catch(() => {});
      cursor = next;
    } while (cursor !== '0');
    ok(res, await testAll(String(req.body?.address || 'Rohini, Delhi').slice(0, 100)));
  },
};

/* ---------- Location permission tracking ---------- */

async function consentQuery(q) {
  const query = { ...dateRange(q, 'updatedAt') };
  if (q.status && CONSENT_STATUS.includes(q.status)) query.status = q.status;
  if (q.platform) query.platform = String(q.platform);
  if (q.source) query.source = String(q.source);
  if (q.linked === 'yes') query.user = { $ne: null };
  if (q.linked === 'no') query.user = null;
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    const users = await User.find({ $or: [{ mobile: rx }, { name: rx }] }).select('_id').limit(200).lean();
    query.$or = [{ deviceId: rx }, { pincode: rx }, { area: rx }, { city: rx }, { user: { $in: users.map((u) => u._id) } }];
  }
  return query;
}

export const consents = {
  list: async (req, res) => {
    const { page, limit, skip } = paginate(req.query);
    const query = await consentQuery(req.query);
    const [items, total] = await Promise.all([
      LocationConsent.find(query).sort('-updatedAt').skip(skip).limit(limit).populate('user', 'name mobile').select('-history').lean(),
      LocationConsent.countDocuments(query),
    ]);
    ok(res, items, 200, { page, limit, total });
  },
  get: async (req, res) => {
    const doc = await LocationConsent.findById(req.params.id).populate('user', 'name mobile email createdAt').lean();
    if (!doc) throw new ApiError(404, 'Record not found');
    ok(res, doc);
  },
  stats: async (req, res) => {
    const match = dateRange(req.query, 'updatedAt');
    const [byStatus, byPlatform, linked, customers, last7] = await Promise.all([
      LocationConsent.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      LocationConsent.aggregate([{ $match: match }, { $group: { _id: { platform: '$platform', status: '$status' }, count: { $sum: 1 } } }]),
      LocationConsent.countDocuments({ ...match, user: { $ne: null } }),
      User.countDocuments({ type: 'customer', deletedAt: null }),
      LocationConsent.aggregate([
        { $match: { updatedAt: { $gte: new Date(Date.now() - 7 * 864e5) } } },
        { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$updatedAt', timezone: 'Asia/Kolkata' } }, status: '$status' }, count: { $sum: 1 } } },
        { $sort: { '_id.day': 1 } },
      ]),
    ]);
    const counts = Object.fromEntries(CONSENT_STATUS.map((s) => [s, byStatus.find((b) => b._id === s)?.count || 0]));
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    ok(res, {
      total, ...counts, linked, customers,
      grantRate: total ? Math.round((counts.granted / total) * 1000) / 10 : 0,
      byPlatform: byPlatform.map((b) => ({ platform: b._id.platform || 'unknown', status: b._id.status, count: b.count })),
      last7: last7.map((d) => ({ day: d._id.day, status: d._id.status, count: d.count })),
    });
  },
  // Granted points for admin map (max 2000)
  points: async (req, res) => {
    const query = { ...(await consentQuery(req.query)), status: 'granted', lat: { $ne: null }, lng: { $ne: null } };
    ok(res, await LocationConsent.find(query).sort('-updatedAt').limit(2000).select('lat lng area city pincode user').populate('user', 'name mobile').lean());
  },
  exportCsv: async (req, res) => {
    const rows = await LocationConsent.find(await consentQuery(req.query)).sort('-updatedAt').limit(50000).populate('user', 'name mobile').lean();
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Device ID', 'Customer', 'Mobile', 'Status', 'Precise', 'Source', 'Platform', 'App Version', 'Area', 'City', 'Pincode', 'Lat', 'Lng', 'First Seen', 'Updated'];
    const lines = rows.map((r) => [r.deviceId, r.user?.name, r.user?.mobile, r.status, r.precise, r.source, r.platform, r.appVersion, r.area, r.city, r.pincode, r.lat, r.lng, r.createdAt?.toISOString(), r.updatedAt?.toISOString()].map(esc).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="location-access-${Date.now()}.csv"`);
    res.send(`﻿${head.join(',')}\n${lines.join('\n')}`);
  },
  forUser: async (userId) => LocationConsent.find({ user: userId }).sort('-updatedAt').select('-history').lean(),
};

/* ---------- Maintenance mode (customer + driver apps) ---------- */

const appMaint = z.object({
  enabled: z.boolean(),
  title: text(80).min(1),
  message: text(300).min(1),
  until: z.coerce.date().nullable().optional().default(null),
});
export const maintenanceSchema = z.object({ customer: appMaint, driver: appMaint });

export const maintenanceMode = {
  get: async (req, res) => ok(res, await getMaintenance()),
  save: async (req, res) => {
    const doc = await saveMaintenance(req.valid.body, req.user._id);
    // Open apps flip to / out of the maintenance screen instantly
    for (const app of ['customer', 'driver']) {
      const m = doc.value[app];
      try { getIO().emit('app:maintenance', { app, maintenance: m.enabled, title: m.title, message: m.message, until: m.until }); } catch { /* socket not ready */ }
    }
    await audit(req, 'maintenance.save', doc, req.valid.body);
    ok(res, doc.value);
  },
};

/* ---------- Cache + background jobs (System health) ---------- */
const QUEUE_INFO = {
  notification: 'Push + in-app notifications, broadcasts',
  email: 'Emails (enquiries, confirmations)',
  sms: 'OTP by SMS / WhatsApp',
  order: 'Payment expiry, slots, low stock, cart reminders, cleanup',
  invoice: 'Invoice PDFs',
};

export const system = {
  cache: async (req, res) => ok(res, await cacheStats()),
  clearCache: async (req, res) => {
    const result = await clearAllCaches({
      notifyClients: () => { try { getIO().emit('app:refresh', { at: Date.now() }); } catch { /* socket not ready */ } },
    });
    await audit(req, 'cache.clear', null, { deleted: result.deleted, website: result.website.ok });
    ok(res, result);
  },
  queues: async (req, res) => {
    const out = [];
    for (const [name, q] of Object.entries(queues)) {
      const [counts, schedulers] = await Promise.all([
        q.getJobCounts('waiting', 'active', 'delayed', 'failed', 'completed', 'prioritized', 'paused'),
        q.getJobSchedulers(0, 50).catch(() => []),
      ]);
      out.push({ name, info: QUEUE_INFO[name] || '', counts, schedules: schedulers.map((s) => ({ key: s.key, pattern: s.pattern, every: s.every, next: s.next })) });
    }
    ok(res, { queues: out, bullBoard: Boolean(process.env.BULL_BOARD_PASSWORD) });
  },
  retryFailed: async (req, res) => {
    const q = queues[req.params.name];
    if (!q) throw new ApiError(404, 'Queue not found');
    await q.retryJobs({ state: 'failed', count: 500 });
    await audit(req, 'queue.retry', null, { queue: req.params.name });
    ok(res, { retried: true });
  },
};
