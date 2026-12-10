import mongoose from 'mongoose';
import { ref } from './_shared.js';

const asset = new mongoose.Schema({
  path: String, // relative path inside the release folder
  hash: String, // base64url SHA-256 (verified by expo-updates on the device)
  key: String, // md5 hex, unique asset key
  contentType: String,
  fileExtension: String,
}, { _id: false });

// One published update (expo-updates protocol) for one platform + channel + runtime version.
// runtimeVersion = native app version ("appVersion" policy) — devices only get bundles built for
// exactly their native runtime, so OTA can never change native code.
const schema = new mongoose.Schema({
  app: { type: String, default: 'customer', index: true },
  platform: { type: String, enum: ['ios', 'android'], required: true },
  channel: { type: String, enum: ['production', 'staging'], default: 'production' },
  runtimeVersion: { type: String, required: true },
  updateId: { type: String, required: true, unique: true }, // UUID sent to expo-updates
  dir: { type: String, required: true }, // folder name in OTA_DIR (shared by rollback copies)
  launchAsset: asset,
  assets: [asset],
  expoClient: mongoose.Schema.Types.Mixed, // public app config (Constants.expoConfig on the device)
  mandatory: { type: Boolean, default: false },
  rolloutPercent: { type: Number, default: 100, min: 0, max: 100 },
  notes: String,
  message: String, // git message / label shown in admin
  isActive: { type: Boolean, default: true },
  rollbackOf: ref('OtaRelease'), // set when this is a republished copy created by a rollback
  stats: { checks: { type: Number, default: 0 }, served: { type: Number, default: 0 } },
  createdBy: ref('User'),
}, { timestamps: true });
schema.index({ app: 1, platform: 1, channel: 1, runtimeVersion: 1, createdAt: -1 });

export default mongoose.model('OtaRelease', schema);
