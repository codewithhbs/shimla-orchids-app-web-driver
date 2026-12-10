// SWR cache persisted to MMKV: screens render last-known data instantly (also offline) and SWR
// revalidates in the background. Only GET responses live here; at most 150 keys are kept.
import { AppState } from 'react-native';
import { mmkv } from './storage';

const KEY = 'swr.cache.v1';
export function mmkvCacheProvider() {
  let entries = [];
  try { entries = JSON.parse(mmkv.getString(KEY) || '[]'); } catch { entries = []; }
  const map = new Map(entries);
  const save = () => {
    try {
      const list = [...map.entries()].filter(([k, v]) => !k.startsWith('$') && v?.data !== undefined && !v.error).slice(-150);
      mmkv.set(KEY, JSON.stringify(list.map(([k, v]) => [k, { data: v.data }])));
    } catch { /* ignore oversized */ }
  };
  // Save when the app goes to background (cheap, and survives the OS killing the app)
  AppState.addEventListener('change', (s) => { if (s !== 'active') save(); });
  return map;
}
