import { z } from 'zod';
import { LocationConsent } from '../../models/index.js';
import { CONSENT_STATUS } from '../../models/LocationConsent.js';
import { ok } from '../../utils/response.js';
import { publicAppConfig } from '../../services/appConfig.js';

// Onboarding slides + location screen + maps client keys
export const config = async (req, res) => ok(res, await publicAppConfig());

export const consentSchema = z.object({
  deviceId: z.string().trim().min(8).max(100),
  status: z.enum(CONSENT_STATUS),
  precise: z.boolean().nullable().optional(),
  source: z.enum(['onboarding', 'select_location', 'settings', 'checkout', 'home']).default('onboarding'),
  platform: z.enum(['android', 'ios', 'web']).optional(),
  appVersion: z.string().max(20).optional(),
  osVersion: z.string().max(30).optional(),
  deviceModel: z.string().max(60).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  pincode: z.string().regex(/^\d{6}$/).optional(),
  area: z.string().max(120).optional(),
  city: z.string().max(80).optional(),
});

// Guest or logged-in. Call on Allow / Not Now, and again after login to link user.
export async function saveConsent(req, res) {
  const { deviceId, status, source, ...info } = req.valid.body;
  console.log(req)
  const doc = (await LocationConsent.findOne({ deviceId })) || new LocationConsent({ deviceId, status });
  const changed = doc.isNew || doc.status !== status || doc.history.at(-1)?.source !== source;
  for (const [k, v] of Object.entries(info)) if (v !== undefined) doc[k] = v;
  if (status !== 'granted') { doc.lat = undefined; doc.lng = undefined; doc.precise = null; }
  if (status === 'granted' && doc.status !== 'granted') doc.grantedAt = new Date();
  doc.status = status;
  doc.source = source;
  if (req.user?.type === 'customer') doc.user = req.user._id;
  if (changed) doc.history = [...doc.history, { status, source }].slice(-50);
  await doc.save();
  ok(res, { id: doc._id, status: doc.status, linked: Boolean(doc.user) });
}

