// Everything that lives for the signed-in session: push, socket listeners, location watch, the
// floating bubble when backgrounded while online, and syncing the incoming queue on every foreground.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useSWRConfig } from 'swr';
import { useAuth } from '../store/auth';
import { useDuty } from '../store/duty';
import { useIncoming } from '../store/incoming';
import { useAppStatus } from '../store/appStatus';
import { setupPush, teardownPush } from '../lib/push';
import { getSocket, closeSocket } from '../lib/socket';
import { startForegroundWatch, stopForegroundWatch, isOnlineLocal } from '../lib/tracking';
import { toast } from '../components/Toast';
import { haptic } from '../lib/haptics';
import { DriverAlert } from '../../modules/driver-alert';

export function useDriverSession() {
  const status = useAuth((s) => s.status);
  const { mutate } = useSWRConfig();

  useEffect(() => {
    if (status !== 'authed') return undefined;
    const refreshLists = () => mutate((k) => /^\/(deliveries|summary|earnings|cash|notifications)/.test(Array.isArray(k) ? k[0] : String(k)), undefined, { revalidate: true });

    const connect = () => {
      const s = getSocket();
      s.off('delivery:assigned').on('delivery:assigned', ({ deliveryId }) => { haptic.warn(); useIncoming.getState().add(deliveryId); refreshLists(); });
      s.off('delivery:removed').on('delivery:removed', ({ orderId }) => { useIncoming.getState().remove(orderId); toast('An order was reassigned', 'error'); refreshLists(); });
      s.off('order:status').on('order:status', ({ orderId, status: st }) => {
        if (st === 'cancelled') { useIncoming.getState().remove(orderId); toast('Order cancelled by store/customer', 'error'); haptic.error(); }
        refreshLists();
        mutate((k) => String(Array.isArray(k) ? k[0] : k).startsWith('/deliveries/'));
      });
      s.off('app:maintenance').on('app:maintenance', (p) => { if (p.app === 'driver') useAppStatus.getState().set(p); });
      // Admin pressed "Clear all cache": refetch everything on screen
      s.off('app:refresh').on('app:refresh', () => { mutate(() => true); useIncoming.getState().refresh(); });
      if (!s.connected) s.connect();
    };

    const onActive = () => {
      DriverAlert.hideBubble();
      DriverAlert.stop(); // opened from the ring: the in-app card takes over
      connect();
      startForegroundWatch();
      useIncoming.getState().refresh();
      useAuth.getState().refreshMe().then(() => useDuty.getState().resume());
      refreshLists();
    };

    setupPush();
    onActive();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') onActive();
      else if (st === 'background') {
        closeSocket();
        stopForegroundWatch(); // background task keeps reporting while online
        if (isOnlineLocal()) DriverAlert.showBubble();
      }
    });
    return () => { sub.remove(); closeSocket(); stopForegroundWatch(); teardownPush(); DriverAlert.hideBubble(); };
  }, [status, mutate]);
}
