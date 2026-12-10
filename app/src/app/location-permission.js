// "Allow Location Access" (texts/image from admin → Location Access). Records consent for analytics.
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';
import { Screen } from '../components/Screen';
import { Button } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { usePrefs } from '../store/prefs';
import { askPermission, currentPosition, locate, sendConsent } from '../lib/location';
import { useLocation } from '../store/location';
import { haptic } from '../lib/haptics';
import { colors, font } from '../theme';

export default function LocationPermission() {
  const { data } = useApi('/app-config');
  const c = data?.onboarding?.location || {};
  const [busy, setBusy] = useState(false);

  const done = (path) => { usePrefs.getState().set({ locationAsked: true }); router.replace(path); };

  const allow = async () => {
    setBusy(true);
    try {
      const p = await askPermission();
      if (!p.granted) {
        sendConsent(p.canAskAgain ? 'denied' : 'blocked', 'onboarding');
        haptic.warn();
        // Permanently denied: the OS won't show the dialog again, only Settings can change it
        if (!p.canAskAgain) Linking.openSettings();
        return done('/select-location');
      }
      haptic.success();
      const pos = await currentPosition();
      const r = await locate(pos.lat, pos.lng).catch(() => null);
      sendConsent('granted', 'onboarding', { precise: p.precise, lat: pos.lat, lng: pos.lng, pincode: r?.address?.pincode, area: r?.address?.area, city: r?.address?.city });
      if (r) useLocation.getState().setFromLocate(r);
      done({ pathname: '/select-location', params: { lat: pos.lat, lng: pos.lng } });
    } catch {
      done('/select-location');
    } finally { setBusy(false); }
  };
  const skip = () => { sendConsent('skipped', 'onboarding'); done('/select-location'); };

  return (
    <Screen edges={['top', 'bottom']} style={{ paddingHorizontal: 24 }}>
      <View style={styles.center}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.art}>
          {c.image ? <Image source={c.image} style={{ width: '100%', height: '100%' }} contentFit="contain" />
            : <><View style={styles.ring} /><Ionicons name="location" size={84} color={colors.primary} /></>}
        </Animated.View>
        <Animated.View entering={FadeInUp.delay(150)} style={{ alignItems: 'center' }}>
          <Text style={[font.h1, { textAlign: 'center' }]}>{c.title || 'Allow Location Access'}</Text>
          <Text style={styles.sub}>{c.subtitle || 'Find the best local products near you'}</Text>
          <Text style={styles.note}>{c.note || 'We need your location to deliver fresh products in your area.'}</Text>
        </Animated.View>
      </View>
      <Button title={c.allowText || 'Allow Location'} icon="navigate" loading={busy} onPress={allow} />
      {!c.required && <Button title={c.skipText || 'Not Now'} variant="ghost" onPress={skip} style={{ marginTop: 6 }} />}
    </Screen>
  );
}
const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  art: { width: 230, height: 230, borderRadius: 115, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  ring: { position: 'absolute', width: 170, height: 170, borderRadius: 85, borderWidth: 2, borderColor: '#CFE0C9', borderStyle: 'dashed' },
  sub: { ...font.body, color: colors.muted, textAlign: 'center', marginTop: 10 },
  note: { ...font.small, textAlign: 'center', marginTop: 16, lineHeight: 18, paddingHorizontal: 12 },
});
