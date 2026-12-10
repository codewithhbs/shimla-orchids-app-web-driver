// Fly-to-cart. A product bubble arcs from the tapped ADD button / image to the cart target.
//   flyFromRef(ref, imageUri)  → call from anywhere (add buttons, weight sheet, product detail)
//   useFlyTarget()             → spread on the view that should receive the bubble (CartBar, detail top-bar cart)
//   <FlyHost />                → mounted once in the root layout, draws the bubbles
//   useLanded()                → counter that ticks when a bubble lands (CartBar uses it to bump)
// Targets live in a stack: the most recently mounted visible target wins, so a screen pushed on top of
// Home flies to its own cart button, and Home's CartBar takes over again when you go back.
import { useEffect, useRef } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { create } from 'zustand';
import { haptic } from './haptics';
import { colors } from '../theme';

const SIZE = 58;
const DURATION = 720;
const useFly = create(() => ({ items: [], landed: 0 }));
export const useLanded = () => useFly((s) => s.landed);

let seq = 0;
const targets = []; // [{ ref }]

const measure = (ref) => new Promise((resolve) => {
  const node = ref?.current;
  if (!node?.measureInWindow) { resolve(null); return; }
  const t = setTimeout(() => resolve(null), 150); // frozen / unmounted views may never call back
  node.measureInWindow((x, y, w, h) => { clearTimeout(t); resolve(w || h ? { x, y, w, h } : null); });
});
const center = (m) => ({ x: m.x + m.w / 2, y: m.y + m.h / 2 });

async function findTarget() {
  const win = Dimensions.get('window');
  for (let i = targets.length - 1; i >= 0; i--) {
    const m = await measure(targets[i].ref);
    if (m && m.x >= -2 && m.x < win.width && m.y >= -2 && m.y < win.height) return center(m);
  }
  return null;
}

export async function flyFromRef(ref, uri) {
  if (!uri) return;
  const src = await measure(ref);
  if (!src) return;
  let to = await findTarget();
  // First add: the cart bar is still mounting. Give it one frame-ish and try again.
  if (!to) { await new Promise((r) => setTimeout(r, 140)); to = await findTarget(); }
  const win = Dimensions.get('window');
  to = to || { x: win.width / 2, y: win.height - 90 };
  const id = ++seq;
  useFly.setState((s) => ({ items: [...s.items.slice(-3), { id, uri, from: center(src), to }] }));
  setTimeout(() => {
    useFly.setState((s) => ({ items: s.items.filter((i) => i.id !== id), landed: s.landed + 1 }));
    haptic.light();
  }, DURATION);
}

export function useFlyTarget() {
  const ref = useRef(null);
  useEffect(() => {
    const entry = { ref };
    targets.push(entry);
    return () => { const i = targets.indexOf(entry); if (i >= 0) targets.splice(i, 1); };
  }, []);
  return { ref, collapsable: false };
}

function Bubble({ item }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: DURATION, easing: Easing.bezier(0.3, 0.1, 0.2, 1) }); }, [p]);
  const { from, to } = item;
  const lift = Math.min(170, Math.abs(to.y - from.y) * 0.45 + 70);
  const style = useAnimatedStyle(() => {
    const t = p.value;
    return {
      opacity: t > 0.88 ? (1 - t) * 8.3 : 1,
      transform: [
        { translateX: from.x + (to.x - from.x) * t - SIZE / 2 },
        { translateY: from.y + (to.y - from.y) * t - lift * Math.sin(Math.PI * t) - SIZE / 2 },
        { rotate: `${t * 260}deg` },
        { scale: 1 - 0.72 * t },
      ],
    };
  });
  return (
    <Animated.View style={[styles.bubble, style]}>
      <Image source={item.uri} style={styles.img} contentFit="contain" />
    </Animated.View>
  );
}

export function FlyHost() {
  const items = useFly((s) => s.items);
  if (!items.length) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {items.map((it) => <Bubble key={it.id} item={it} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute', top: 0, left: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2, padding: 7,
    backgroundColor: '#fff', borderWidth: 2, borderColor: colors.primary,
    shadowColor: '#0F172A', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  img: { width: '100%', height: '100%' },
});
