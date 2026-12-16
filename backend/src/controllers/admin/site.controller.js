import { z } from 'zod';
import { Enquiry } from '../../models/index.js';
import { ENQUIRY_STATUS } from '../../models/Enquiry.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit, dateRange, escapeRegex } from './_helpers.js';
import { paginate } from '../../utils/pagination.js';
import { getSite, saveSite, SITE_DEFAULT } from '../../services/siteConfig.js';
import { NAMES, getIntegrationMasked, saveIntegration, testIntegration } from '../../services/integrations.js';

/* ---------- Website content ---------- */
const section = z.record(z.string(), z.any());
export const siteSchema = z.object(Object.fromEntries(Object.keys(SITE_DEFAULT).map((k) => [k, Array.isArray(SITE_DEFAULT[k]) ? z.array(section).max(20) : section]))).partial();

export const site = {
  get: async (req, res) => ok(res, await getSite()),
  save: async (req, res) => {
    const data = await saveSite(req.valid.body, req.user._id);
    await audit(req, 'site.update', null, { sections: Object.keys(req.valid.body) });
    ok(res, data);
  },
  defaults: async (req, res) => ok(res, SITE_DEFAULT),
};

/* ---------- Integrations ---------- */
const nameOf = (req) => {
  if (!NAMES.includes(req.params.name)) throw new ApiError(404, 'Unknown integration');
  return req.params.name;
};
const s = (n = 300) => z.string().trim().max(n);
export const integrationSchemas = {
  razorpay: z.object({ enabled: z.boolean(), mode: z.enum(['test', 'live']), keyId: s(60), keySecret: s(120), webhookSecret: s(120), businessName: s(60), themeColor: s(10), clear_keySecret: z.boolean(), clear_webhookSecret: z.boolean() }).partial(),
  r2: z.object({ accountId: s(60), endpoint: s(200), accessKeyId: s(120), secretAccessKey: s(200), publicBucket: s(63), privateBucket: s(63), publicUrl: s(200), signedUrlExpires: z.coerce.number().int().min(60).max(86400), clear_secretAccessKey: z.boolean() }).partial(),
  smtp: z.object({ enabled: z.boolean(), host: s(120), port: z.coerce.number().int().min(1).max(65535), secure: z.boolean(), user: s(120), pass: s(200), fromName: s(60), fromEmail: s(120), notifyEmail: s(200), clear_pass: z.boolean() }).partial(),
  whatsapp: z.object({ enabled: z.boolean(), apiVersion: s(10), phoneNumberId: s(40), businessAccountId: s(40), accessToken: s(600), otpTemplate: s(80), otpLanguage: s(10), otpCopyButton: z.boolean(), clear_accessToken: z.boolean() }).partial(),
  hoverchat: z.object({ enabled: z.boolean(), baseUrl: s(200), apiKey: s(200), apiSecret: s(200), channelId: s(80), otpTemplate: s(80), otpLanguage: s(10), otpCopyButton: z.boolean(), sendPath: s(120), clear_apiKey: z.boolean(), clear_apiSecret: z.boolean() }).partial(),
  sms: z.object({ provider: z.enum(['msg91']), authKey: s(120), templateId: s(80), otpChannel: z.enum(['hoverchat', 'sms', 'whatsapp', 'both']), clear_authKey: z.boolean() }).partial(),
};

export const integrations = {
  list: async (req, res) => ok(res, Object.fromEntries(await Promise.all(NAMES.map(async (n) => [n, await getIntegrationMasked(n)])))),
  get: async (req, res) => ok(res, await getIntegrationMasked(nameOf(req))),
  save: async (req, res) => {
    const name = nameOf(req);
    const parsed = integrationSchemas[name].safeParse(req.body || {});
    if (!parsed.success) throw new ApiError(422, parsed.error.issues[0]?.message || 'Invalid data');
    const data = await saveIntegration(name, parsed.data, req.user._id);
    await audit(req, `integration.${name}`, null, { fields: Object.keys(parsed.data).filter((k) => !/secret|pass|token|authKey/i.test(k)) });
    ok(res, data);
  },
  test: async (req, res) => {
    const name = nameOf(req);
    try {
      ok(res, await testIntegration(name, { to: req.body?.to ? String(req.body.to).trim() : undefined }));
    } catch (err) {
      ok(res, { ok: false, message: err.error?.description || err.message || 'Failed' });
    }
  },
};

/* ---------- Enquiries ---------- */
const base = crud(Enquiry, { fields: ['status', 'notes'], search: ['name', 'mobile', 'email', 'city', 'subject'], filters: ['type', 'status'], populate: 'handledBy' });
export const enquiryUpdateSchema = z.object({ status: z.enum(ENQUIRY_STATUS), notes: z.string().max(2000) }).partial();
export const enquiries = {
  list: async (req, res) => {
    const { page, limit, skip } = paginate(req.query);
    const q = { ...dateRange(req.query) };
    for (const k of ['type', 'status']) if (req.query[k]) q[k] = String(req.query[k]);
    if (req.query.q) { const rx = new RegExp(escapeRegex(req.query.q), 'i'); q.$or = ['name', 'mobile', 'email', 'city', 'subject'].map((f) => ({ [f]: rx })); }
    const [items, total] = await Promise.all([Enquiry.find(q).sort('-createdAt').skip(skip).limit(limit).populate('handledBy', 'name').lean(), Enquiry.countDocuments(q)]);
    ok(res, items, 200, { page, limit, total });
  },
  get: base.get,
  update: async (req, res) => {
    const doc = await Enquiry.findByIdAndUpdate(req.params.id, { ...req.valid.body, handledBy: req.user._id }, { returnDocument: 'after' });
    if (!doc) throw new ApiError(404, 'Enquiry not found');
    await audit(req, 'enquiry.update', doc, req.valid.body);
    ok(res, doc);
  },
  remove: async (req, res) => {
    const doc = await Enquiry.findByIdAndDelete(req.params.id);
    if (!doc) throw new ApiError(404, 'Enquiry not found');
    await audit(req, 'enquiry.delete', doc);
    ok(res, { id: doc._id });
  },
  stats: async (req, res) => {
    const rows = await Enquiry.aggregate([{ $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } }]);
    ok(res, rows.map((r) => ({ ...r._id, count: r.count })));
  },
};
