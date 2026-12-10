// Branded "Loading Freshness..." splash. Prefetches app/site config (onboarding slides, maps, brand)
// so the next screens render instantly, then routes to the right entry step.
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import Animated, { FadeIn, FadeInDown, useSharedValue, useAnimatedStyle, withRepeat, withTiming } from 'react-native-reanimated';
import { preload } from 'swr';
import { fetcher } from '../api/client';
import { useAuth } from '../store/auth';
import { useApi } from '../hooks/useApi';
import { nextRoute } from '../lib/flow';
import { Screen } from '../components/Screen';
import { Logo } from '../components/Logo';
import { colors, font } from '../theme';

export default function Splash() {
  const status = useAuth((s) => s.status);
  const { data } = useApi('/app-config');
  const splash = data?.onboarding?.splash || {};
  const bar = useSharedValue(0);
  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));

  useEffect(() => { bar.value = withRepeat(withTiming(1, { duration: 900 }), -1, false); }, [bar]);
  useEffect(() => {
    if (status === 'loading') return undefined;
    // Wait for config at most ~1.2s; cached data from the last launch is usually already there
    const go = () => router.replace(nextRoute());
    const t = setTimeout(go, 1200);
    Promise.allSettled([preload('/app-config', fetcher), preload('/site-config', fetcher)]).then(() => { clearTimeout(t); setTimeout(go, 500); });
    return () => clearTimeout(t);
  }, [status]);

  return (
    <Screen edges={[]} style={styles.wrap}>
      <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: 'center' }}>
        {splash.logo ? <Image source={splash.logo} style={{ width: 200, height: 90 }} contentFit="contain" /> : <Logo size={1.4} />}
        {splash.image ? <Image source={splash.image} style={styles.hero} contentFit="contain" /> : null}
      </Animated.View>
      <Animated.View entering={FadeIn.delay(300)} style={styles.bottom}>
        <Text style={[font.small, { marginBottom: 10 }]}>{splash.loadingText || 'Loading Freshness...'}</Text>
        <View style={styles.track}><Animated.View style={[styles.fill, barStyle]} /></View>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  hero: { width: 260, height: 220, marginTop: 24 },
  bottom: { position: 'absolute', bottom: 80, alignItems: 'center' },
  track: { width: 140, height: 4, borderRadius: 2, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: colors.primary, borderRadius: 2 },
});
