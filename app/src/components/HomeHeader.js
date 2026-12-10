// Home header (Zepto-style): deep purple gradient, big "⚡ ETA" headline, address line with chevron,
// small round icon buttons (alerts + cart) and a white search bar whose hint rotates through product
// names. <CompactBar> fades in when the list scrolls. Same exports / hooks as before: drop-in.
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { Extrapolation, FadeInDown, FadeOutUp, interpolate, useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Touch } from './ui';
import { useApi } from '../hooks/useApi';
import { useLocation } from '../store/location';
import { useCartCount } from '../store/cart';

// ---- Zepto-ish palette -------------------------------------------------------------------
const Z = {
  top: '#0A3818',      // gradient top (deep green)
  mid: '#0F5C26',
  bottom: '#1B8A3A',   // gradient bottom (brighter green)
  brand: '#1B8A3A',    // green accent (search icon)
  yellow: '#FFD23F',   // lightning bolt
  text: '#1A1A1A',
  hint: '#8A8A96',
  glass: 'rgba(255,255,255,0.16)',
  line: '#ECECF0',
  danger: '#FFB4B4',
};

const HINTS = ['apples', 'tomatoes', 'kinnow', 'bananas', 'fresh juice', 'dry fruits'];
const openLocation = () => router.push({ pathname: '/select-location', params: { from: 'home' } });

const RotatingHint = memo(() => {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % HINTS.length), 2300);
    return () => clearInterval(t);
  }, []);
  return (
    <View style={styles.hintRow}>
      <Text style={styles.hintStatic}>Search </Text>
      <View style={styles.hintClip}>
        <Animated.Text key={i} entering={FadeInDown.duration(280)} exiting={FadeOutUp.duration(220)} style={styles.hintWord} numberOfLines={1}>
          “{HINTS[i]}”
        </Animated.Text>
      </View>
    </View>
  );
});

const IconBtn = memo(({ name, onPress, badge, label }) => (
  <Touch onPress={onPress} hapticType="tap" accessibilityLabel={label} style={styles.iconBtn}>
    <Ionicons name={name} size={20} color="#fff" />
    {badge ? (
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
      </View>
    ) : null}
  </Touch>
));

export function HomeHeader() {
  const insets = useSafeAreaInsets();
  const place = useLocation((s) => s.place);
  const serviceable = useLocation((s) => s.serviceable);
  const count = useCartCount();
  const { meta } = useApi('/notifications', { limit: 1 });
  const bad = serviceable === false;

  return (
    <LinearGradient
      colors={[Z.top, Z.mid, Z.bottom]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={[styles.wrap, { paddingTop: insets.top + 10 }]}
    >
      {/* Row 1: ETA + address on the left, icons on the right */}
      <View style={styles.topRow}>
        <Pressable onPress={openLocation} style={styles.etaBlock} accessibilityLabel="Change delivery location">
          <View style={styles.etaRow}>
            <Ionicons name={bad ? 'alert-circle' : 'flash'} size={24} color={bad ? Z.danger : Z.yellow} />
            <Text style={styles.eta}>{bad ? 'Not serviceable' : '30–45 mins'}</Text>
          </View>
          <View style={styles.locRow}>
            <Text style={styles.locTag}>{bad ? 'No delivery here yet' : 'Delivery to'}</Text>
            <Text style={styles.loc} numberOfLines={1}>{place?.label || 'Select location'}</Text>
            <Ionicons name="chevron-down" size={14} color="#fff" />
          </View>
        </Pressable>

        <View style={styles.actions}>
          <IconBtn name="notifications-outline" label="Notifications" badge={meta?.unread || 0} onPress={() => router.push('/notifications')} />
          <IconBtn name="cart-outline" label="Cart" badge={count} onPress={() => router.push('/cart')} />
        </View>
      </View>

      {/* Row 2: search bar */}
      <Pressable onPress={() => router.push('/search')} style={styles.search} accessibilityLabel="Search">
        <Ionicons name="search" size={20} color={Z.brand} />
        <RotatingHint />
        <View style={styles.divider} />
        <Ionicons name="mic-outline" size={20} color={Z.hint} />
      </Pressable>
    </LinearGradient>
  );
}

// Solid mini header that fades in once the big one has scrolled away
export function CompactBar({ scrollY }) {
  const insets = useSafeAreaInsets();
  const place = useLocation((s) => s.place);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [90, 150], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [90, 150], [-14, 0], Extrapolation.CLAMP) }],
  }));
  const props = useAnimatedProps(() => ({ pointerEvents: scrollY.value > 120 ? 'auto' : 'none' }));

  return (
    <Animated.View animatedProps={props} style={[styles.compact, { paddingTop: insets.top + 8 }, style]}>
      <Pressable onPress={openLocation} style={styles.cLoc}>
        <Ionicons name="flash" size={16} color={Z.yellow} />
        <Text style={styles.cText} numberOfLines={1}>{place?.label || 'Select location'}</Text>
        <Ionicons name="chevron-down" size={14} color="#fff" />
      </Pressable>
      <Pressable onPress={() => router.push('/search')} style={styles.cSearch} accessibilityLabel="Search">
        <Ionicons name="search" size={18} color={Z.brand} />
        <Text style={styles.cHint}>Search</Text>
      </Pressable>
    </Animated.View>
  );
}

// ---- styles ------------------------------------------------------------------------------
const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 16 },

  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  etaBlock: { flex: 1 },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  eta: { color: '#fff', fontSize: 26, fontWeight: '900', letterSpacing: -0.6 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  locTag: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  loc: { color: '#fff', fontSize: 13, fontWeight: '800', flexShrink: 1 },

  actions: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Z.glass, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#FF4D4F',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: Z.mid,
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    marginTop: 14,
  },
  hintRow: { flex: 1, flexDirection: 'row', alignItems: 'center', height: 22 },
  hintStatic: { color: Z.hint, fontSize: 14.5 },
  hintClip: { flex: 1, height: 22, overflow: 'hidden', justifyContent: 'center' },
  hintWord: { color: Z.text, fontSize: 14.5, fontWeight: '700' },
  divider: { width: 1, height: 22, backgroundColor: Z.line },

  compact: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: Z.mid,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderBottomColor: 'rgba(255,255,255,0.15)',
  },
  cLoc: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  cText: { color: '#fff', fontWeight: '800', fontSize: 14, flexShrink: 1 },
  cSearch: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 14, height: 38 },
  cHint: { color: Z.hint, fontWeight: '600', fontSize: 13 },
});