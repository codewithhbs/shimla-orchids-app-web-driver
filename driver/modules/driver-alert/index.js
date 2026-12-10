// JS side of the Android-only DriverAlert module (modules/driver-alert/android). On iOS (and in Expo Go)
// the native module is absent, so every call is a safe no-op and permission checks report "granted".
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

const Native = Platform.OS === 'android' ? requireOptionalNativeModule('DriverAlert') : null;
const call = (fn, fallback) => (...args) => { try { return Native?.[fn] ? Native[fn](...args) : fallback; } catch { return fallback; } };

export const DriverAlert = {
  available: Boolean(Native),
  ring: call('ring'),                 // (title, body) loud looping alert + open app
  stop: call('stop'),
  bringToFront: call('bringToFront'),
  showBubble: call('showBubble'),
  hideBubble: call('hideBubble'),
  setShowOnLockScreen: call('setShowOnLockScreen'),
  canDrawOverlays: call('canDrawOverlays', true),
  openOverlaySettings: call('openOverlaySettings'),
  canUseFullScreenIntent: call('canUseFullScreenIntent', true),
  openFullScreenIntentSettings: call('openFullScreenIntentSettings'),
  isIgnoringBatteryOptimizations: call('isIgnoringBatteryOptimizations', true),
  openBatterySettings: call('openBatterySettings'),
};
