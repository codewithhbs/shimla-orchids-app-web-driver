// Root: providers, session side effects and global overlays (incoming order, maintenance, OTA, offline, toast).
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import NetInfo from '@react-native-community/netinfo';
import { SWRConfig } from 'swr';
import { fetcher } from '../api/client';
import { mmkvCacheProvider } from '../lib/swrCache';
import { useAuth } from '../store/auth';
import { useDriverSession } from '../hooks/useDriverSession';
import { isOnline } from '../hooks/useOnline';
import { ToastHost } from '../components/Toast';
import { OfflineBanner } from '../components/OfflineBanner';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { MaintenanceGate } from '../components/MaintenanceGate';
import { IncomingOrder } from '../components/IncomingOrder';
import { colors } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const swr = {
  fetcher,
  provider: mmkvCacheProvider,
  dedupingInterval: 3000,
  errorRetryCount: 2,
  keepPreviousData: true,
  isOnline,
  isVisible: () => AppState.currentState === 'active',
  initFocus(cb) {
    let prev = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => { if (prev.match(/inactive|background/) && next === 'active') cb(); prev = next; });
    return () => sub.remove();
  },
  initReconnect(cb) {
    let was = true;
    return NetInfo.addEventListener((s) => { const now = Boolean(s.isConnected); if (now && !was) cb(); was = now; });
  },
};

function Session() { useDriverSession(); return null; }

export default function RootLayout() {
  const status = useAuth((s) => s.status);
  useEffect(() => { useAuth.getState().bootstrap(); }, []);
  useEffect(() => { if (status !== 'loading') SplashScreen.hideAsync().catch(() => {}); }, [status]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
        <SWRConfig value={swr}>
          <BottomSheetModalProvider>
            <Session />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: Platform.OS === 'android' ? 'slide_from_right' : 'default' }}>
              <Stack.Screen name="index" options={{ animation: 'fade' }} />
              <Stack.Screen name="(tabs)" options={{ animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="delivery/[id]" options={{ animation: 'fade' }} />
            </Stack>
            {status === 'authed' && <IncomingOrder />}
            <UpdatePrompt />
            <OfflineBanner />
            <ToastHost />
            <MaintenanceGate />
          </BottomSheetModalProvider>
        </SWRConfig>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}