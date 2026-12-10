// Self-hosted OTA for the customer + driver apps (?app=driver on the manifest URL), implementing the expo-updates protocol (v0 + v1).
//
// Device:  GET  /ota/manifest                 ← expo-updates calls this (updates.url in app config)
//          GET  /ota/assets/:id/*              ← bundle + asset files (hash-verified on device)
// Deploy:  POST /ota/publish                   ← app-mobile/scripts/ota-publish.mjs (header x-ota-token)
// Admin:   /admin/ota/releases                 ← list / toggle / rollback / rollout
//
// Safety model:
// - Releases are scoped to platform + channel + runtimeVersion (native app version). A store build with
//   new native code has a new runtimeVersion and never receives bundles built for older native code.
// - Manifests are RSA-signed when OTA_PRIVATE_KEY(_PATH) is set; the app rejects unsigned/forged ones.
// - Every file carries a SHA-256 hash that expo-updates verifies before use.
// - expo-updates itself rolls back to the previous working update if a new one crashes on launch.
// - Pulling a release (isActive=false) republishes the previous good release as a new update, or tells
//   devices to roll back to the embedded bundle when there is none.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';
import { OtaRelease } from '../models/index.js';
import { ok } from '../utils/response.js';
import { paginate } from '../utils/pagination.js';
import { ApiError } from '../utils/ApiError.js';
import { OTA_DIR, fileHashes, signManifest, bucket, MIME } from '../services/ota.js';

const publicBase = (req) => (process.env.OTA_PUBLIC_URL || `${req.protocol}://${req.get('host')}/api/v1`).replace(/\/$/, '');

/* ---------------------------------------------------------------- manifest */
function multipart(res, parts, protocol) {
  const boundary = `ota-${crypto.randomBytes(12).toString('hex')}`;
  const body = parts.map(({ name, json, headers = {} }) => {
    const head = [`Content-Disposition: form-data; name="${name}"`, 'Content-Type: application/json; charset=utf-8', ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`)];
    return `--${boundary}\r\n${head.join('\r\n')}\r\n\r\n${json}\r\n`;
  }).join('') + `--${boundary}--\r\n`;
  res.set({
    'expo-protocol-version': String(protocol), 'expo-sfv-version': '0',
    'cache-control': 'private, max-age=0', 'content-type': `multipart/mixed; boundary=${boundary}`,
  });
  res.send(body);
}

function signedPart(name, obj, wantSignature) {
  const json = JSON.stringify(obj);
  const sig = signManifest(json);
  if (wantSignature && !sig) throw new ApiError(500, 'Code signing requested but OTA_PRIVATE_KEY is not configured');
  return { name, json, headers: sig ? { 'expo-signature': sig } : {} };
}

function manifestFor(r, base) {
  const url = (a) => `${base}/ota/assets/${r._id}/${a.path.split('/').map(encodeURIComponent).join('/')}`;
  return {
    id: r.updateId,
    createdAt: r.createdAt.toISOString(),
    runtimeVersion: r.runtimeVersion,
    launchAsset: { hash: r.launchAsset.hash, key: r.launchAsset.key, contentType: 'application/javascript', url: url(r.launchAsset) },
    assets: r.assets.map((a) => ({ hash: a.hash, key: a.key, contentType: a.contentType, fileExtension: a.fileExtension, url: url(a) })),
    metadata: {},
    // Read on the device via Updates.manifest.extra / useUpdates().availableUpdate.manifest.extra
    extra: { expoClient: r.expoClient || {}, mandatory: r.mandatory, notes: r.notes || '', releaseId: String(r._id) },
  };
}

export async function manifest(req, res) {
  const protocol = Number(req.get('expo-protocol-version') || 0);
  const platform = req.get('expo-platform') || req.query.platform;
  const runtimeVersion = req.get('expo-runtime-version') || req.query['runtime-version'];
  const channel = req.get('expo-channel-name') || 'production';
  const currentId = req.get('expo-current-update-id');
  const clientId = req.get('eas-client-id') || req.get('expo-client-id') || req.ip;
  const wantSignature = Boolean(req.get('expo-expect-signature'));
  if (!['ios', 'android'].includes(platform)) throw new ApiError(400, 'expo-platform header must be ios or android');
  if (!runtimeVersion) throw new ApiError(400, 'expo-runtime-version header required');
  if (!['production', 'staging'].includes(channel)) throw new ApiError(400, 'Unknown channel');

  const app = req.query.app === 'driver' ? 'driver' : 'customer';
  const scope = { app, platform, channel, runtimeVersion };
  const active = await OtaRelease.find({ ...scope, isActive: true }).sort('-createdAt').limit(20).lean();
  const latest = active.find((r) => r.rolloutPercent >= 100 || bucket(clientId, r.updateId) < r.rolloutPercent);

  const noUpdate = () => (protocol >= 1
    ? multipart(res, [signedPart('directive', { type: 'noUpdateAvailable' }, wantSignature)], protocol)
    : res.status(204).set({ 'expo-protocol-version': '0', 'cache-control': 'private, max-age=0' }).end());

  if (!latest) {
    // The device runs a pulled update and nothing replaces it → back to the embedded bundle
    if (protocol >= 1 && currentId && await OtaRelease.exists({ updateId: currentId, isActive: false })) {
      return multipart(res, [signedPart('directive', { type: 'rollBackToEmbedded', parameters: { commitTime: new Date().toISOString() } }, wantSignature)], protocol);
    }
    return noUpdate();
  }
  if (currentId && currentId === latest.updateId) return noUpdate();

  OtaRelease.updateOne({ _id: latest._id }, { $inc: { 'stats.checks': 1 } }).catch(() => {});
  multipart(res, [signedPart('manifest', manifestFor(latest, publicBase(req)), wantSignature)], protocol);
}

export async function asset(req, res) {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Not found');
  const r = await OtaRelease.findById(req.params.id).select('dir launchAsset assets').lean();
  if (!r) throw new ApiError(404, 'Not found');
  const rel = [].concat(req.params.path || req.params[0] || []).join('/');
  const a = [r.launchAsset, ...r.assets].find((x) => x.path === rel);
  if (!a) throw new ApiError(404, 'Not found');
  if (a === r.launchAsset) OtaRelease.updateOne({ _id: r._id }, { $inc: { 'stats.served': 1 } }).catch(() => {});
  // Immutable: content never changes for a given release + path. sendFile supports Range requests.
  res.sendFile(path.join(OTA_DIR, r.dir, a.path), { headers: { 'Content-Type': a.contentType, 'Cache-Control': 'public, max-age=31536000, immutable' } });
}

/* ---------------------------------------------------------------- publish */
export const schemas = {
  publish: z.object({
    app: z.enum(['customer', 'driver']).default('customer'),
    platform: z.enum(['ios', 'android']), channel: z.enum(['production', 'staging']).default('production'),
    runtimeVersion: z.string().min(1).max(60), launchAsset: z.string().min(1),
    expoClient: z.string().default('{}'), message: z.string().max(300).optional(), notes: z.string().max(1000).optional(),
    mandatory: z.preprocess((v) => v === true || v === 'true', z.boolean()).default(false),
    rolloutPercent: z.coerce.number().int().min(0).max(100).default(100),
  }),
  update: z.object({ mandatory: z.boolean(), rolloutPercent: z.number().int().min(0).max(100), notes: z.string().max(1000), isActive: z.boolean() }).partial(),
};

// Each file is sent as a multipart field named by its relative path inside the expo export folder.
export const uploadFiles = multer({ dest: path.join(OTA_DIR, 'tmp'), limits: { fileSize: 60 * 1024 * 1024, files: 2000 } }).any();

export function deployAuth(req, res, next) {
  const token = process.env.OTA_DEPLOY_TOKEN;
  const given = String(req.headers['x-ota-token'] || '');
  if (!token || given.length !== token.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(token))) return next(new ApiError(401, 'Invalid OTA deploy token'));
  next();
}

export async function publish(req, res) {
  const files = req.files || [];
  const dir = crypto.randomUUID();
  try {
    const data = schemas.publish.parse(req.body);
    const safe = (p) => {
      const n = path.posix.normalize(String(p)).replace(/^\/+/, '');
      if (!n || n.startsWith('..') || n.includes('\0')) throw new ApiError(422, `Bad file path ${p}`);
      return n;
    };
    if (!files.some((f) => safe(f.fieldname) === safe(data.launchAsset))) throw new ApiError(422, 'Launch bundle file missing');
    const entries = [];
    for (const f of files) {
      const rel = safe(f.fieldname);
      const dest = path.join(OTA_DIR, dir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.renameSync(f.path, dest);
      const ext = path.extname(rel).slice(1).toLowerCase();
      entries.push({ path: rel, ...(await fileHashes(dest)), contentType: MIME[ext] || 'application/octet-stream', fileExtension: ext ? `.${ext}` : '' });
    }
    const launch = entries.find((e) => e.path === safe(data.launchAsset));
    const release = await OtaRelease.create({
      ...data, updateId: crypto.randomUUID(), dir,
      expoClient: JSON.parse(data.expoClient || '{}'),
      launchAsset: { ...launch, contentType: 'application/javascript' },
      assets: entries.filter((e) => e !== launch),
    });
    ok(res, { id: release._id, updateId: release.updateId, platform: release.platform, runtimeVersion: release.runtimeVersion, assets: release.assets.length }, 201);
  } catch (err) {
    fs.rm(path.join(OTA_DIR, dir), { recursive: true, force: true }, () => {});
    throw err;
  } finally {
    for (const f of files) if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
  }
}

/* ---------------------------------------------------------------- admin */
export async function list(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const f = {};
  for (const k of ['app', 'platform', 'channel', 'runtimeVersion']) if (req.query[k]) f[k] = String(req.query[k]);
  const [items, total] = await Promise.all([
    OtaRelease.find(f).select('-assets -expoClient').sort('-createdAt').skip(skip).limit(limit).lean(),
    OtaRelease.countDocuments(f),
  ]);
  ok(res, items, 200, { page, limit, total });
}

export async function update(req, res) {
  const r = await OtaRelease.findById(req.params.id);
  if (!r) throw new ApiError(404, 'Release not found');
  const pulling = r.isActive && req.valid.body.isActive === false;
  Object.assign(r, req.valid.body);
  await r.save();
  let republished = null;
  if (pulling) {
    // Rollback = republish the previous good release with a new id/createdAt so devices switch to it.
    // (expo-updates always runs the newest update it knows; a new id makes the old code "newest" again.)
    const scope = { app: r.app, platform: r.platform, channel: r.channel, runtimeVersion: r.runtimeVersion };
    const newer = await OtaRelease.exists({ ...scope, isActive: true, createdAt: { $gt: r.createdAt } });
    const prev = !newer && await OtaRelease.findOne({ ...scope, isActive: true, createdAt: { $lt: r.createdAt } }).sort('-createdAt').lean();
    if (prev) {
      const { _id, updateId, createdAt, updatedAt, stats, ...copy } = prev;
      republished = await OtaRelease.create({ ...copy, updateId: crypto.randomUUID(), rollbackOf: r._id, notes: copy.notes, message: `Rollback of ${r.message || r.updateId.slice(0, 8)} → ${prev.message || updateId.slice(0, 8)}`, createdBy: req.user?._id });
    }
    // No previous release → /ota/manifest answers rollBackToEmbedded to devices on the pulled update.
  }
  ok(res, { release: r, republished });
}

export async function remove(req, res) {
  const r = await OtaRelease.findById(req.params.id);
  if (!r) throw new ApiError(404, 'Release not found');
  if (r.isActive) throw new ApiError(409, 'Deactivate (pull) the release before deleting it');
  await r.deleteOne();
  // Files are shared with rollback copies; delete the folder only when nothing else uses it
  if (!(await OtaRelease.exists({ dir: r.dir }))) fs.rm(path.join(OTA_DIR, r.dir), { recursive: true, force: true }, () => {});
  ok(res, { deleted: true });
}
