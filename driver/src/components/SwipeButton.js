// "Swipe to accept" slider (as in the design). Swipe past 75% to confirm; anything less springs back.
// PanResponder keeps it dependency-free; the knob position is a Reanimated value so it stays smooth.
import { memo, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, PanResponder, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { haptic } from '../lib/haptics';

const KNOB = 64;
const PAD = 5;

export const SwipeButton = memo(({ label, onComplete, color = '#2DB84C', loading, disabled, style }) => {
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const max = Math.max(width - KNOB - PAD * 2, 1);
  const done = useRef(false);

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !disabled && !loading,
    onMoveShouldSetPanResponder: (_, g) => !disabled && !loading && Math.abs(g.dx) > 4,
    onPanResponderGrant: () => { done.current = false; haptic.tap(); },
    onPanResponderMove: (_, g) => { x.value = Math.min(Math.max(g.dx, 0), max); },
    onPanResponderRelease: (_, g) => {
      if (g.dx > max * 0.75) {
        x.value = withTiming(max, { duration: 120 });
        if (!done.current) { done.current = true; haptic.success(); onComplete?.(() => { x.value = withSpring(0); }); }
      } else x.value = withSpring(0, { damping: 16 });
    },
    onPanResponderTerminate: () => { x.value = withSpring(0); },
  }), [disabled, loading, max, onComplete, x]);

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const text = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, max * 0.6], [1, 0], 'clamp') }));
  const fill = useAnimatedStyle(() => ({ width: x.value + KNOB + PAD }));

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.track, { backgroundColor: color, opacity: disabled ? 0.5 : 1 }, style]} accessibilityRole="adjustable" accessibilityLabel={label}>
      <Animated.View style={[styles.fill, fill]} />
      <Animated.Text style={[styles.label, text]} numberOfLines={1}>{label}</Animated.Text>
      <Animated.View {...responder.panHandlers} style={[styles.knob, knob]}>
        {loading ? <ActivityIndicator color={color} /> : <Ionicons name="chevron-forward-outline" size={30} color={color} style={{ marginRight: -14 }} />}
        {!loading && <Ionicons name="chevron-forward-outline" size={30} color={color} />}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  track: { height: KNOB + PAD * 2, borderRadius: (KNOB + PAD * 2) / 2, justifyContent: 'center', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: (KNOB + PAD * 2) / 2 },
  label: { position: 'absolute', left: KNOB + 24, right: 20, textAlign: 'center', color: '#fff', fontSize: 18, fontWeight: '800' },
  knob: { position: 'absolute', left: PAD, width: KNOB + 26, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
});
