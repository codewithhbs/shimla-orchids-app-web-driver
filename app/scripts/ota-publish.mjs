#!/usr/bin/env node
// Publish an OTA update (JS bundle + assets) to our own backend.
//
//   OTA_URL=https://api.shimlaorchids.com/api/v1  OTA_DEPLOY_TOKEN=xxx  \
//   npm run ota:publish -- --channel production --platform all --message "Fix cart badge" [--mandatory] [--rollout 25] [--notes "..."]
//
// Steps: `expo export` (Hermes bytecode per platform) → read dist/metadata.json → upload each file as a
// multipart field named by its path → the server hashes files, stores them and starts serving the manifest.
// runtimeVersion = app.json "version" (policy appVersion). Only devices on that exact native version
// receive the update, so never publish JS that needs native code missing from that store build.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const flag = (name) => args.includes(`--${name}`);

const API = (process.env.OTA_URL || process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
const TOKEN = process.env.OTA_DEPLOY_TOKEN;
const channel = opt('channel', 'production');
const platforms = opt('platform', 'all') === 'all' ? ['android', 'ios'] : [opt('platform')];
const message = opt('message', '');
const notes = opt('notes', '');
const rollout = opt('rollout', '100');
const mandatory = flag('mandatory');
// Which app this folder is (customer | driver); set in package.json "otaApp"
const APP = JSON.parse(fs.readFileSync('package.json', 'utf8')).otaApp || 'customer';

if (!API || !TOKEN) { console.error('Set OTA_URL (…/api/v1) and OTA_DEPLOY_TOKEN'); process.exit(1); }
if (!['production', 'staging'].includes(channel)) { console.error('--channel must be production or staging'); process.exit(1); }

const appJson = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;
const runtimeVersion = appJson.version; // runtimeVersion policy "appVersion"
// Public config the device exposes as Constants.expoConfig after the update
const expoConfig = JSON.parse(execSync('npx expo config --type public --json', { encoding: 'utf8', env: { ...process.env, OTA_CHANNEL: channel } }));

const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
console.log(`› Exporting ${platforms.join(' + ')} for runtime ${runtimeVersion} (${channel})…`);
execSync(`npx expo export --output-dir ${out} ${platforms.map((p) => `--platform ${p}`).join(' ')}`, { stdio: 'inherit', env: { ...process.env, OTA_CHANNEL: channel } });
const meta = JSON.parse(fs.readFileSync(path.join(out, 'metadata.json'), 'utf8'));

for (const platform of platforms) {
  const pm = meta.fileMetadata?.[platform];
  if (!pm) { console.warn(`! No export for ${platform}, skipped`); continue; }
  const form = new FormData();
  const add = (rel) => form.append(rel, new Blob([fs.readFileSync(path.join(out, rel))]), path.basename(rel));
  Object.entries({ app: APP, platform, channel, runtimeVersion, launchAsset: pm.bundle, expoClient: JSON.stringify(expoConfig), message, notes, mandatory: String(mandatory), rolloutPercent: rollout })
    .forEach(([k, v]) => form.append(k, v));
  add(pm.bundle);
  // Asset files keep their own extension so the server sets the right content type
  for (const a of pm.assets) {
    const withExt = `${a.path}.${a.ext}`;
    if (!fs.existsSync(path.join(out, withExt))) fs.copyFileSync(path.join(out, a.path), path.join(out, withExt));
    add(withExt);
  }
  process.stdout.write(`› Uploading ${platform} (${pm.assets.length + 1} files)… `);
  const res = await fetch(`${API}/ota/publish`, { method: 'POST', headers: { 'x-ota-token': TOKEN }, body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) { console.error(`failed: ${res.status} ${body.message || ''}`); process.exit(1); }
  console.log(`ok → update ${body.data.updateId}`);
}
console.log('✓ Published. Devices download it in the background and apply it on next launch (or immediately if --mandatory).');
