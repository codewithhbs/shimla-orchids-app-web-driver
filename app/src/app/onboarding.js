// 3 onboarding slides (managed in admin → Onboarding Screens). Paging list with animated dots.
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedScrollHandler, useSharedValue, useAnimatedStyle, interpolate, interpolateColor, Extrapolation } from 'react-native-reanimated';
import { Screen } from '../components/Screen';
import { Button, Touch } from '../components/ui';
import { Logo } from '../components/Logo';
import { useApi } from '../hooks/useApi';
import { usePrefs } from '../store/prefs';
import { nextRoute } from '../lib/flow';
import { colors } from '../theme';

const FALLBACK = [
  { _id: '1', icon: 'nutrition-outline', title: 'Fresh from the orchards', subtitle: 'Hand-picked fruits and vegetables sourced directly from farms.' },
  { _id: '2', icon: 'bicycle-outline', title: 'Fast doorstep delivery', subtitle: 'Choose a slot that suits you, or get it in 30–45 minutes.' },
  { _id: '3', icon: 'shield-checkmark-outline', title: 'Quality you can trust', subtitle: 'No chemicals, premium quality, easy refunds if anything is off.' },
];

function Dot({ i, x, w }) {
  const s = useAnimatedStyle(() => {
    const p = interpolate(x.value / w, [i - 1, i, i + 1], [0, 1, 0], Extrapolation.CLAMP);
    return {
      width: 6 + p * 12,
      backgroundColor: interpolateColor(p, [0, 1], [colors.faint, colors.primary]),
    };
  });
  return <Animated.View style={[styles.dot, s]} />;
}

export default function Onboarding() {
  const { width } = useWindowDimensions();
  const { data } = useApi('/app-config');
  const slides = data?.onboarding?.slides?.length ? data.onboarding.slides : FALLBACK;
  const showSkip = data?.onboarding?.showSkip !== false;
  const ref = useRef(null);
  const [index, setIndex] = useState(0);
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });
  const last = index >= slides.length - 1;

  // zustand's setState always exists; the store may not expose a `set` action.
  const finish = () => {
    usePrefs.setState({ onboarded: true });
    router.replace(nextRoute());
  };
  const next = () => {
    if (last) return finish();
    ref.current?.scrollToIndex({ index: index + 1 });
    setIndex(index + 1);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Logo size={0.8} />
        {showSkip && !last ? (
          <Touch hitSlop={10} onPress={finish} accessibilityLabel="Skip onboarding">
            <Text style={styles.skip}>Skip</Text>
          </Touch>
        ) : (
          <View />
        )}
      </View>

      <Animated.FlatList
        ref={ref}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        keyExtractor={(s) => String(s._id)}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={styles.art}>
              {item.image ? (
                <Image source={item.image} style={styles.artImg} contentFit="contain" transition={200} />
              ) : (
                <Ionicons name={item.icon || 'leaf-outline'} size={96} color={colors.primary} />
              )}
            </View>
            <Text style={styles.title}>{item.title}</Text>
            {item.subtitle ? <Text style={styles.sub}>{item.subtitle}</Text> : null}
          </View>
        )}
      />

      <View style={styles.dots}>
        {slides.map((s, i) => (
          <Dot key={s._id} i={i} x={x} w={width} />
        ))}
      </View>

      <View style={styles.cta}>
        <Button title={last ? slides[index]?.buttonText || 'Get started' : 'Next'} icon={last ? null : 'arrow-forward'} onPress={next} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  skip: { color: colors.primary, fontWeight: '800', fontSize: 14 },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  art: {
    width: '100%',
    height: 280,
    borderRadius: 16,
    backgroundColor: colors.soft,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
    overflow: 'hidden',
  },
  artImg: { width: '100%', height: '100%' },
  title: { fontSize: 26, fontWeight: '900', color: colors.text, letterSpacing: -0.6, textAlign: 'center' },
  sub: { fontSize: 14, fontWeight: '600', color: colors.muted, textAlign: 'center', marginTop: 10, lineHeight: 21, paddingHorizontal: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginVertical: 20 },
  dot: { height: 6, borderRadius: 3 },
  cta: { paddingHorizontal: 16, paddingBottom: 12 },
});