// Floating "View cart" bar above the tab bar (Zepto-style, green). A free-delivery strip with a thin progress
// line is attached to the top of the bar, the whole card bumps when items are added, and the basket icon is
// where the fly-to-cart animation lands. Same props / hooks as before: drop-in.
import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useCart, useCartCount } from '../store/cart';
import { useLocation } from '../store/location';
import { useFlyTarget } from '../lib/fly';
import { rupees } from '../lib/format';
import { Touch } from './ui';
import { colors, shadow } from '../theme';

export function CartBar({ bottom = 12 }) {
  const count = useCartCount();
  const subtotal = useCart((s) => s.subtotal);
  const free = useLocation((s) => s.freeDeliveryAbove);
  const target = useFlyTarget('bar');
  const bump = useSharedValue(1);
  const progress = useSharedValue(0);
  const prev = useRef(count);
  const bumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  const left = free ? Math.max(0, free - subtotal) : 0;
  const unlocked = free > 0 && left === 0;

  useEffect(() => {
    if (count > prev.current) bump.value = withSequence(withTiming(1.04, { duration: 110 }), withSpring(1, { damping: 8, stiffness: 260 }));
    prev.current = count;
  }, [count, bump]);
  useEffect(() => { progress.value = withTiming(free ? Math.min(1, subtotal / free) : 0, { duration: 600 }); }, [subtotal, free, progress]);

  if (!count) return null;
  return (
    <Animated.View entering={FadeInDown.springify().damping(16)} exiting={FadeOutDown} style={[styles.wrap, { bottom }]}>
      {/* outer view carries the shadow; inner one clips the rounded corners */}
      <Animated.View style={[styles.shadowBox, bumpStyle]}>
        <View style={styles.card}>
          {free > 0 && (
            <View style={[styles.strip, unlocked && styles.stripDone]}>
              <Ionicons name={unlocked ? 'gift' : 'bicycle'} size={14} color={unlocked ? '#8A5A00' : colors.primaryDark} />
              <Text style={[styles.stripText, unlocked && { color: '#8A5A00' }]} numberOfLines={1}>
                {unlocked ? 'Free delivery unlocked 🎉' : `Add ${rupees(left)} more for free delivery`}
              </Text>
              <View style={[styles.track, unlocked && { backgroundColor: 'rgba(138,90,0,0.15)' }]}>
                <Animated.View style={[styles.fill, unlocked && { backgroundColor: '#E0A100' }, barStyle]} />
              </View>
            </View>
          )}

          <Touch onPress={() => router.push('/cart')} hapticType="light" scale={0.99} style={styles.bar} accessibilityLabel="View cart">
            <View {...target} style={styles.icon}>
              <Ionicons name="basket" size={19} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.count}>{count} item{count > 1 ? 's' : ''}</Text>
              <Text style={styles.total}>{rupees(subtotal)}</Text>
            </View>
            <Text style={styles.cta}>View cart</Text>
            <View style={styles.chev}>
              <Ionicons name="chevron-forward" size={16} color="#fff" />
            </View>
          </Touch>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12 },
  shadowBox: { borderRadius: 16, backgroundColor: colors.primary, ...shadow(4) },
  card: { borderRadius: 16, overflow: 'hidden' },

  // free-delivery strip
  strip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primarySoft, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 },
  stripDone: { backgroundColor: colors.accentSoft },
  stripText: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(15,92,38,0.15)' },
  fill: { height: 3, backgroundColor: colors.primary },

  // main bar
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 10 },
  icon: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  count: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, fontWeight: '700' },
  total: { color: '#fff', fontSize: 17, fontWeight: '900', letterSpacing: -0.2 },
  cta: { color: '#fff', fontWeight: '800', fontSize: 15 },
  chev: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
});