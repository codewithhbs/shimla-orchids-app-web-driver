// Fly-to-cart: a product image arcs from the tapped ADD button to the cart bar.
// `flyFromRef(ref, uri)` can be called from anywhere; <FlyHost /> (mounted once in the root layout)
// draws the animation. The cart bar registers itself as the landing point with `useFlyTarget('bar')`.
import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { colors } from '../theme';

const SIZE = 46;
const DURATION = 650;
const useFly = create(() => ({ items: [], targets: {} }));
let seq = 0;

const setTarget = (key, pos) => useFly.setState((s) => ({ targets: { ...s.targets, [key]: pos } }));
const clearTarget = (key) => useFly.setState((s) => {
  const targets = { ...s.targets };
  delete targets[key];
  return { targets };
});

export function flyFromRef(ref, uri) {
  if (!uri || !ref?.current?.measureInWindow) return;
  ref.current.measureInWindow((x, y, w, h) => {
    if (!w && !h) return;
    const id = ++seq;
    useFly.setState((s) => ({ items: [...s.items.slice(-3), { id, uri, x: x + w / 2, y: y + h / 2 }] }));
    // Remove after the animation so no worklet callback is needed
    setTimeout(() => useFly.setState((s) => ({ items: s.items.filter((i) => i.id !== id) })), DURATION + 80);
  });
}

// Spread the returned props on the view that should receive the flying image
export function useFlyTarget(key) {
  const ref = useRef(null);
  const onLayout = useCallback(() => {
    ref.current?.measureInWindow?.((x, y, w, h) => { if (w || h) setTarget(key, { x: x + w / 2, y: y + h / 2 }); });
  }, [key]);
  useEffect(() => () => clearTarget(key), [key]);
  return { ref, onLayout, collapsable: false };
}

function Dot({ item, to }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: DURATION, easing: Easing.bezier(0.4, 0, 0.2, 1) }); }, [p]);
  const style = useAnimatedStyle(() => {
    const t = p.value;
    const arc = -90 * Math.sin(Math.PI * t); // rises first, then drops into the cart
    return {
      opacity: t > 0.85 ? (1 - t) * 6.6 : 1,
      transform: [
        { translateX: item.x + (to.x - item.x) * t - SIZE / 2 },
        { translateY: item.y + (to.y - item.y) * t + arc - SIZE / 2 },
        { scale: 1 - 0.7 * t },
      ],
    };
  });
  return (
    <Animated.View style={[styles.dot, style]}>
      <Image source={item.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
    </Animated.View>
  );
}

export function FlyHost() {
  const items = useFly((s) => s.items);
  const bar = useFly((s) => s.targets.bar);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  if (!items.length) return null;
  const to = bar || { x: 46, y: height - insets.bottom - 90 };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {items.map((it) => <Dot key={it.id} item={it} to={to} />)}
    </View>
  );
}
