// Full-screen lock while the admin has the customer app in maintenance. Sits above the whole stack,
// swallows touches and the Android back button, and re-checks every 30 s so it unlocks on its own.
import { useEffect } from 'react';
import { AppState, BackHandler, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useAppStatus, checkAppStatus } from '../store/appStatus';
import { Logo } from './Logo';
import { Button } from './ui';
import { colors, font, radius } from '../theme';

const fmt = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function MaintenanceGate() {
  const { maintenance, title, message, until } = useAppStatus();
  const spin = useSharedValue(0);
  const gear = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));

  // Launch + every foreground
  useEffect(() => {
    checkAppStatus();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') checkAppStatus(); });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!maintenance) return undefined;
    spin.value = withRepeat(withSequence(withTiming(25, { duration: 600 }), withTiming(-25, { duration: 600 })), -1, true);
    const t = setInterval(checkAppStatus, 30000);
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => { clearInterval(t); back.remove(); };
  }, [maintenance, spin]);

  if (!maintenance) return null;
  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.wrap} accessibilityViewIsModal>
      <StatusBar style="dark" />
      <Logo size={1.1} />
      <Animated.View style={[styles.icon, gear]}><Ionicons name="construct" size={44} color={colors.primary} /></Animated.View>
      <Text style={[font.h2, { textAlign: 'center' }]}>{title || 'We’ll be back soon'}</Text>
      <Text style={[font.body, styles.msg]}>{message || 'The app is under maintenance. Please check back shortly.'}</Text>
      {until ? <View style={styles.eta}><Ionicons name="time-outline" size={16} color={colors.primary} /><Text style={font.label}>Expected back by {fmt(until)}</Text></View> : null}
      <Button title="Try again" icon="refresh" variant="outline" onPress={checkAppStatus} style={{ marginTop: 28, alignSelf: 'stretch' }} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, zIndex: 1000, elevation: 1000, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32 },
  icon: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 36, marginBottom: 20 },
  msg: { textAlign: 'center', color: colors.muted, marginTop: 8, lineHeight: 21 },
  eta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18, backgroundColor: colors.primarySoft, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
});
