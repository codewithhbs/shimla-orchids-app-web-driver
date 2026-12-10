// Rider push. Token → /me/device (app: driver).
// - delivery_assigned: Android receives DATA-ONLY high-priority FCM. Killed/background → index.js
//   handler calls DriverAlert.ring (looping sound + full-screen + app opens). Foreground → in-app ring.
//   iOS shows a time-sensitive alert with the 25 s sound.
// - Everything else: normal notification on the "orders" channel; tap opens the linked screen.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getMessaging, getToken, onMessage, onTokenRefresh, requestPermission, registerDeviceForRemoteMessages, AuthorizationStatus, onNotificationOpenedApp, getInitialNotification } from '@react-native-firebase/messaging';
import { mutate } from 'swr';
import { post } from '../api/client';
import { mmkv } from './storage';
import { openLink, linkFor, usePendingLink } from './links';
import { useIncoming } from '../store/incoming';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let unsub = [];
const handled = new Set();
export const pushToken = () => mmkv.getString('push.token');
const refreshInbox = () => mutate((k) => ['/notifications', '/summary'].includes(Array.isArray(k) ? k[0] : k), undefined, { revalidate: true });

export async function createChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('orders', { name: 'Order updates', importance: Notifications.AndroidImportance.HIGH, lightColor: '#1F5A2E' });
}

export async function setupPush() {
  try {
    await createChannels();
    if (Platform.OS === 'android') {
      const p = await Notifications.requestPermissionsAsync();
      if (!p.granted) return;
    }
    const m = getMessaging();
    if (Platform.OS === 'ios') {
      const status = await requestPermission(m);
      if (status !== AuthorizationStatus.AUTHORIZED && status !== AuthorizationStatus.PROVISIONAL) return;
      await registerDeviceForRemoteMessages(m);
    }
    const token = await getToken(m);
    if (token && token !== pushToken()) {
      await post('/me/device', { token, platform: Platform.OS });
      mmkv.set('push.token', token);
    }
    unsub.forEach((f) => f());
    unsub = [
      onTokenRefresh(m, async (t) => { await post('/me/device', { token: t, platform: Platform.OS }).catch(() => {}); mmkv.set('push.token', t); }),
      onMessage(m, async (msg) => {
        const d = msg.data || {};
        refreshInbox();
        if (d.type === 'delivery_assigned') { useIncoming.getState().add(d.deliveryId); return; } // overlay rings
        if (d.type === 'delivery_removed' || d.type === 'delivery_cancelled') useIncoming.getState().remove(d.orderId);
        const title = msg.notification?.title || d.title;
        if (!title) return;
        await Notifications.scheduleNotificationAsync({
          content: { title, body: msg.notification?.body || d.body, data: d },
          trigger: Platform.OS === 'android' ? { channelId: 'orders' } : null,
        });
      }),
      onNotificationOpenedApp(m, (msg) => openLink(linkFor(msg?.data))),
    ];
    const sub = Notifications.addNotificationResponseReceivedListener((r) => openLink(linkFor(r.notification.request.content.data)));
    unsub.push(() => sub.remove());
    const initial = await getInitialNotification(m);
    if (initial && !handled.has(initial.messageId)) { handled.add(initial.messageId); usePendingLink.setState({ path: linkFor(initial.data) }); }
  } catch { /* best effort */ }
}

export function teardownPush() {
  unsub.forEach((f) => f()); unsub = [];
  mmkv.remove('push.token');
}
