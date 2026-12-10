// Push notifications: FCM token → backend (/me/device). Android 13+ and iOS both need a runtime
// permission. iOS additionally needs the APNs token before FCM can issue one (registerDeviceForRemoteMessages).
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getMessaging, getToken, onMessage, onTokenRefresh, requestPermission, registerDeviceForRemoteMessages, AuthorizationStatus, onNotificationOpenedApp, getInitialNotification } from '@react-native-firebase/messaging';
import { post } from '../api/client';
import { usePrefs } from '../store/prefs';
import { mmkv } from './storage';
import { openLink, linkFor, usePendingLink } from './links';
import { mutate } from 'swr';

// Foreground behaviour: FCM does not display notifications while the app is open, so we show them
// via expo-notifications (respecting the in-app "Notifications" setting).
Notifications.setNotificationHandler({
  handleNotification: async () => {
    const on = usePrefs.getState().notifications;
    return { shouldShowBanner: on, shouldShowList: on, shouldPlaySound: on, shouldSetBadge: false };
  },
});

let unsub = [];
const handled = new Set(); // initial taps already routed (setupPush can run more than once)
export const pushToken = () => mmkv.getString('push.token');

// Tap → screen. Payload carries `link` (admin broadcast / support) or `type` + `orderId`
const openFromData = (data) => openLink(linkFor(data || {}));
// Refresh the bell badge + list whenever something new arrives
const refreshInbox = () => mutate((k) => (Array.isArray(k) ? k[0] : k) === '/notifications', undefined, { revalidate: true });
const channel = Platform.OS === 'android' ? { channelId: 'orders' } : null;

export async function setupPush() {
  try {
    if (Platform.OS === 'android') {
      // Channel controls sound/importance on Android 8+; must exist before the first notification
      // Id must match android.notification.channelId sent by the backend worker
      await Notifications.setNotificationChannelAsync('orders', { name: 'Orders & offers', importance: Notifications.AndroidImportance.HIGH, lightColor: '#1F5A2E', vibrationPattern: [0, 200, 120, 200] });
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
        refreshInbox();
        const title = msg.notification?.title || msg.data?.title;
        if (!title) return;
        await Notifications.scheduleNotificationAsync({ content: { title, body: msg.notification?.body || msg.data?.body, data: msg.data || {} }, trigger: channel });
      }),
      onNotificationOpenedApp(m, (msg) => openFromData(msg?.data)),
    ];
    const sub = Notifications.addNotificationResponseReceivedListener((r) => openFromData(r.notification.request.content.data));
    unsub.push(() => sub.remove());
    // Cold start from a tap: park the target; tabs layout opens it once the entry flow is done
    const initial = await getInitialNotification(m);
    if (initial && !handled.has(initial.messageId)) { handled.add(initial.messageId); usePendingLink.setState({ path: linkFor(initial.data || {}) }); }
  } catch { /* push is best effort (e.g. simulator without APNs) */ }
}

export function teardownPush() {
  unsub.forEach((f) => f()); unsub = [];
  mmkv.remove('push.token');
}
