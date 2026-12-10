// Bottom tabs: Home / Categories / Wishlist / Orders / Profile. Guests are sent to login.
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Redirect, Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../store/auth';
import { usePrefs } from '../../store/prefs';
import { requireAuth } from '../../lib/flow';
import { haptic } from '../../lib/haptics';
import { usePendingLink, takePendingLink } from '../../lib/links';
import { colors } from '../../theme';

const GATED = ['wishlist', 'orders', 'profile']; // need an account; guests are sent to login
const TABS = [
  ['index', 'Home', 'home'],
  ['categories', 'Categories', 'grid'],
  ['wishlist', 'Wishlist', 'heart'],
  ['orders', 'Orders', 'receipt'],
  ['profile', 'Profile', 'person'],
];

export default function TabsLayout() {
  const status = useAuth((s) => s.status);
  const guestOk = usePrefs((s) => s.guest);
  const insets = useSafeAreaInsets();
  const pending = usePendingLink((s) => s.path);
  // Deep link / push tap that arrived before sign-in finished: open it now that we're on the tabs
  useEffect(() => {
    if (status !== 'authed' || !pending) return undefined;
    const t = setTimeout(() => { const p = takePendingLink(); if (p && p !== '/') router.push(p); }, 350);
    return () => clearTimeout(t);
  }, [status, pending]);
  if (status === 'guest' && !guestOk) return <Redirect href="/login" />;
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.tap() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        // Taller bar on Android (no home indicator inset) so icons don't hug the gesture area
        tabBarStyle: {
          backgroundColor: colors.card, borderTopWidth: 0, height: 62 + insets.bottom, paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, Platform.OS === 'android' ? 8 : 0),
          elevation: 12, shadowColor: '#1F3A24', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 },
        },
        // Keep inactive tabs mounted but frozen → instant switching without re-rendering hidden tabs
        freezeOnBlur: true,
        lazy: true,
        animation: 'fade',
      }}>
      {TABS.map(([name, title, icon]) => (
        <Tabs.Screen key={name} name={name}
          listeners={GATED.includes(name) ? { tabPress: (e) => { if (useAuth.getState().status !== 'authed') { e.preventDefault(); requireAuth(`/(tabs)/${name}`); } } } : undefined}
          options={{
          title,
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? icon : `${icon}-outline`} size={23} color={color} />,
        }} />
      ))}
    </Tabs>
  );
}