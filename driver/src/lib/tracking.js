// Rider location.
// - Foreground: watchPosition every ~1.5 s → socket `driver:location` (smooth live map for the customer)
//   and the local `usePosition` store (own marker, distances).
// - Background / screen off: expo-location background task with an Android foreground service
//   ("You're online") posting to REST every ≥4 s. iOS uses "Always" permission + background location mode.
// Only while the rider is online. The active order id travels with each fix so the backend relays it
// to that customer's tracking room.
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { create } from 'zustand';
import { mmkv } from './storage';
import { getSocket } from './socket';
import { DriverAlert } from '../../modules/driver-alert';

export const LOCATION_TASK = 'rider-location';
export const usePosition = create(() => ({ pos: null })); // { lat, lng, heading, speed, accuracy, at }

const ONLINE = 'duty.online';
export const isOnlineLocal = () => mmkv.getBoolean(ONLINE) === true;
export const setOnlineLocal = (v) => mmkv.set(ONLINE, Boolean(v));
export const activeOrder = () => mmkv.getString('active.orderId') || undefined;
export const setActiveOrder = (id) => (id ? mmkv.set('active.orderId', String(id)) : mmkv.remove('active.orderId'));

const toPos = (c) => ({ lat: c.latitude, lng: c.longitude, heading: c.heading >= 0 ? c.heading : null, speed: c.speed >= 0 ? c.speed : null, accuracy: c.accuracy, at: Date.now() });
const body = (p) => ({ orderId: activeOrder(), lat: p.lat, lng: p.lng, ...(p.heading != null && { heading: p.heading }), ...(p.speed != null && { speed: p.speed }) });

// Must be defined at module scope (index.js imports this file) so it also runs headless after the app is killed
let lastPost = 0;
TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const p = toPos(data.locations[data.locations.length - 1].coords);
  usePosition.setState({ pos: p });
  if (AppState.currentState === 'active' || !isOnlineLocal()) return; // foreground watcher handles it
  if (Date.now() - lastPost < 4000) return;
  lastPost = Date.now();
  try {
    const { post, loadTokens, accessToken } = await import('../api/client');
    if (!accessToken()) await loadTokens();
    await post('/location', body(p));
  } catch { /* offline: next fix retries */ }
});

let watch = null;
export async function startForegroundWatch() {
  if (watch) return;
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return;
  // Instant first fix from cache so the map doesn't open on the default city
  Location.getLastKnownPositionAsync().then((l) => { if (l && !usePosition.getState().pos) usePosition.setState({ pos: toPos(l.coords) }); }).catch(() => {});
  watch = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1500, distanceInterval: 3 },
    (l) => {
      const p = toPos(l.coords);
      usePosition.setState({ pos: p });
      if (!isOnlineLocal()) return;
      const s = getSocket();
      if (s.connected) s.emit('driver:location', body(p));
    },
  ).catch(() => null);
}
export function stopForegroundWatch() { watch?.remove(); watch = null; }

export async function startBackgroundUpdates() {
  const bg = await Location.getBackgroundPermissionsAsync();
  if (!bg.granted) return false;
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) return true;
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 5000,
    distanceInterval: 15,
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.AutomotiveNavigation,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'You’re online',
      notificationBody: 'Receiving new orders and sharing your location for deliveries',
      notificationColor: '#1F5A2E',
      killServiceOnDestroy: false,
    },
  });
  return true;
}

export async function stopDuty() {
  setOnlineLocal(false);
  setActiveOrder(null);
  DriverAlert.hideBubble();
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => {});
  }
}
