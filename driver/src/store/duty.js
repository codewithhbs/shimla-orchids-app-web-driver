// Online / offline duty. Going online needs location "Always" (Android background + foreground service)
// so the rider keeps receiving orders and sharing location with the screen off.
import { create } from 'zustand';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { patch, errMsg } from '../api/client';
import { useAuth } from './auth';
import { setOnlineLocal, startBackgroundUpdates, startForegroundWatch, stopDuty } from '../lib/tracking';
import { toast } from '../components/Toast';
import { haptic } from '../lib/haptics';
import { DriverAlert } from '../../modules/driver-alert';

// Everything the rider must allow before going online (drives the /setup checklist)
export async function missingPermissions() {
  const [fg, bg] = await Promise.all([Location.getForegroundPermissionsAsync(), Location.getBackgroundPermissionsAsync()]);
  const miss = [];
  if (!fg.granted) miss.push('location');
  if (!bg.granted) miss.push('background');
  if (Platform.OS === 'android' && !DriverAlert.canDrawOverlays()) miss.push('overlay');
  return miss;
}

export const useDuty = create((set, getState) => ({
  busy: false,
  async goOnline() {
    if (getState().busy) return;
    const miss = await missingPermissions();
    if (miss.includes('location') || miss.includes('background')) { router.push('/setup'); return; }
    set({ busy: true });
    try {
      await patch('/me/online', { isOnline: true });
      useAuth.getState().setProfile({ isOnline: true });
      setOnlineLocal(true);
      await startBackgroundUpdates();
      await startForegroundWatch();
      haptic.success();
      toast('You are online', 'success');
    } catch (e) { toast(errMsg(e), 'error'); } finally { set({ busy: false }); }
  },
  async goOffline() {
    if (getState().busy) return;
    set({ busy: true });
    try {
      await patch('/me/online', { isOnline: false });
      useAuth.getState().setProfile({ isOnline: false });
      await stopDuty();
      haptic.light();
      toast('You are offline');
    } catch (e) { toast(errMsg(e), 'error'); } finally { set({ busy: false }); }
  },
  // Server says online (e.g. after app restart): make sure tracking is running again
  async resume() {
    if (!useAuth.getState().profile?.isOnline) { setOnlineLocal(false); return; }
    setOnlineLocal(true);
    await startBackgroundUpdates().catch(() => {});
  },
}));
