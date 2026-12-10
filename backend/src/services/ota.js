// Self-hosted expo-updates server helpers (storage, hashing, code signing, rollout bucketing).
// Protocol: https://docs.expo.dev/technical-specs/expo-updates-1/
import crypto from 'node:crypto';
import { onCacheFlush } from './cache.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const OTA_DIR = process.env.OTA_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../storage/ota');
fs.mkdirSync(path.join(OTA_DIR, 'tmp'), { recursive: true });

export const fileHashes = (file) => new Promise((resolve, reject) => {
  const sha = crypto.createHash('sha256');
  const md5 = crypto.createHash('md5');
  fs.createReadStream(file)
    .on('data', (d) => { sha.update(d); md5.update(d); })
    .on('end', () => resolve({ hash: sha.digest('base64url'), key: md5.digest('hex') }))
    .on('error', reject);
});

// Private key matching the certificate configured in the app (expo-updates codesigning:generate).
let cachedKey;
onCacheFlush(() => { cachedKey = undefined; });
export function signingKey() {
  if (cachedKey !== undefined) return cachedKey;
  const pem = process.env.OTA_PRIVATE_KEY?.replace(/\\n/g, '\n')
    || (process.env.OTA_PRIVATE_KEY_PATH && fs.existsSync(process.env.OTA_PRIVATE_KEY_PATH) ? fs.readFileSync(process.env.OTA_PRIVATE_KEY_PATH, 'utf8') : null);
  cachedKey = pem || null;
  return cachedKey;
}

// expo-signature structured header value: sig="<base64 RSA-SHA256>", keyid="main"
export function signManifest(body) {
  const key = signingKey();
  if (!key) return null;
  const sig = crypto.createSign('RSA-SHA256').update(body).sign(key, 'base64');
  return `sig="${sig}", keyid="main"`;
}

// Stable 0–99 bucket per device for staged rollouts (same device always lands in the same bucket).
export const bucket = (clientId, updateId) => crypto.createHash('sha1').update(`${clientId}:${updateId}`).digest().readUInt16BE(0) % 100;

export const MIME = { js: 'application/javascript', hbc: 'application/javascript', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', ttf: 'font/ttf', otf: 'font/otf', json: 'application/json', mp4: 'video/mp4', mp3: 'audio/mpeg', wav: 'audio/wav' };
