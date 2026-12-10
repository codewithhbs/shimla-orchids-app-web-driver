// Side effects that live for the whole logged-in session: cart/wishlist sync, push registration and
// realtime order status. Everything is torn down on logout.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useSWRConfig } from 'swr';
import { useAuth } from '../store/auth';
import { useCart } from '../store/cart';
import { useWishlist } from '../store/wishlist';
import { setupPush, teardownPush } from '../lib/push';
import { getSocket, closeSocket } from '../lib/socket';
import { STATUS_LABEL } from '../lib/format';
import { toast } from '../components/Toast';
import { haptic } from '../lib/haptics';
import { useAppStatus } from '../store/appStatus';

export function useSession() {
  const status = useAuth((s) => s.status);
  const { mutate } = useSWRConfig();

  useEffect(() => {
    if (status !== 'authed') return undefined;
    useCart.getState().syncGuest(); // merges a guest cart into the account, then loads it
    useWishlist.getState().load();
    setupPush();

    const connect = () => {
      const s = getSocket();
      s.off('order:status').on('order:status', ({ orderId, status: st }) => {
        haptic.light();
        toast(`Order update: ${STATUS_LABEL[st] || st}`, 'success');
        // Refresh any cached screen that shows this order
        mutate((key) => (Array.isArray(key) ? String(key[0]) : String(key)).includes('/orders'), undefined, { revalidate: true });
        mutate(`/orders/${orderId}`); mutate(`/orders/${orderId}/track`);
      });
      // Admin toggled maintenance: lock/unlock without waiting for the next API call
      s.off('app:maintenance').on('app:maintenance', (p) => { if (p.app === 'customer') useAppStatus.getState().set(p); });
      // Admin pressed "Clear all cache": refetch everything on screen (prices, banners, config, cart)
      s.off('app:refresh').on('app:refresh', () => {
        mutate(() => true);
        useCart.getState().load();
        useWishlist.getState().load();
      });
      if (!s.connected) s.connect();
    };
    connect();
    // Disconnect in background: iOS would suspend it anyway, Android keeps draining battery otherwise
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') { connect(); useCart.getState().load(); } else closeSocket();
    });
    return () => { sub.remove(); closeSocket(); teardownPush(); };
  }, [status, mutate]);
}