// MMKV: synchronous, very fast key-value storage (no async bridge hop like AsyncStorage).
// Used for persisted zustand stores and small caches. Tokens live in SecureStore instead (keychain/keystore).
import { createMMKV } from 'react-native-mmkv';

export const mmkv = createMMKV({ id: 'shimla-orchids' });

// zustand `persist` adapter
export const zustandStorage = {
  getItem: (k) => mmkv.getString(k) ?? null,
  setItem: (k, v) => mmkv.set(k, v),
  removeItem: (k) => mmkv.remove(k),
};

export const getJSON = (k, fallback = null) => {
  try { const v = mmkv.getString(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};
export const setJSON = (k, v) => mmkv.set(k, JSON.stringify(v));

// Stable anonymous device id (location consent, OTA rollout bucket)
export function deviceId() {
  let id = mmkv.getString('device.id');
  if (!id) {
    id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
    mmkv.set('device.id', id);
  }
  return id;
}
