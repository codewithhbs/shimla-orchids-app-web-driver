// Root layout: providers, global overlays (toast, offline banner, OTA prompt, weight sheet, maintenance lock) and the stack.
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
import { useSession } from '../hooks/useSession';
import { isOnline } from '../hooks/useOnline';
import { ToastHost } from '../components/Toast';
import { OfflineBanner } from '../components/OfflineBanner';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { WeightSheet } from '../components/WeightSheet';
import { MaintenanceGate } from '../components/MaintenanceGate';
import { colors } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: true, duration: 250 });

// SWR has no React Native focus/reconnect detection by default; wire it to AppState + NetInfo.
const swr = {
  fetcher,
  provider: mmkvCacheProvider,
  dedupingInterval: 4000,
  errorRetryCount: 2,
  keepPreviousData: true,
  isOnline: isOnline,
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

function Session() { useSession(); return null; }

export default function RootLayout() {
  const status = useAuth((s) => s.status);
  useEffect(() => { useAuth.getState().bootstrap(); }, []);
  // Native splash stays until we know whether the user is logged in (avoids a login-screen flash)
  useEffect(() => { if (status !== 'loading') SplashScreen.hideAsync().catch(() => {}); }, [status]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardProvider>
        <SWRConfig value={swr}>
          <BottomSheetModalProvider>
            <Session />
            <Stack screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              // iOS: native push with swipe-back gesture. Android: slide matches Material motion.
              animation: Platform.OS === 'android' ? 'slide_from_right' : 'default',
              gestureEnabled: true,
            }}>
              <Stack.Screen name="index" options={{ animation: 'fade' }} />
              <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="(tabs)" options={{ animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="checkout/success" options={{ animation: 'fade', gestureEnabled: false }} />
            </Stack>
            <WeightSheet />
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
