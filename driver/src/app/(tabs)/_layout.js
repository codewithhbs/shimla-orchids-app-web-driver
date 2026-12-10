// Bottom tabs: Home / History / Earnings / Profile. Opens any link parked before sign-in.
// Uses our own TabBar (in layout flow, nav-bar aware) instead of the built-in absolute-positioned one.
import { useEffect } from 'react';
import { Redirect, Tabs, router } from 'expo-router';
import { useAuth } from '../../store/auth';
import { usePendingLink, takePendingLink } from '../../lib/links';
import { TabBar } from '../../components/TabBar';
import { colors } from '../../theme';

export default function TabsLayout() {
  const status = useAuth((s) => s.status);
  const pending = usePendingLink((s) => s.path);
  useEffect(() => {
    if (status !== 'authed' || !pending) return undefined;
    const t = setTimeout(() => { const p = takePendingLink(); if (p && p !== '/') router.push(p); }, 300);
    return () => clearTimeout(t);
  }, [status, pending]);
  if (status === 'guest') return <Redirect href="/login" />;
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        freezeOnBlur: true,
        lazy: true,
        animation: 'fade',
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="earnings" options={{ title: 'Earnings' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}