import { useSyncExternalStore } from 'react';
import NetInfo from '@react-native-community/netinfo';

// One NetInfo subscription shared by every component (useSyncExternalStore avoids extra renders).
let online = true;
const subs = new Set();
NetInfo.addEventListener((s) => {
  const next = Boolean(s.isConnected) && s.isInternetReachable !== false;
  if (next !== online) { online = next; subs.forEach((f) => f()); }
});
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useOnline = () => useSyncExternalStore(subscribe, () => online);
export const isOnline = () => online;
