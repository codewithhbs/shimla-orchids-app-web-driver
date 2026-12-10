// Auto-playing, looping banner slider.
//  • advances every `interval` ms, pauses while the user drags (+5 s after release) and when the screen is blurred
//  • scroll-driven: slides scale a little, renderItem gets the shared scroll value `x` for parallax
//  • animated pill dots (active dot stretches as you swipe)
import { memo, useCallback, useRef } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';
import { colors } from '../theme';

const AnimatedList = Animated.createAnimatedComponent(FlatList);

const Slide = memo(({ index, x, step, width, children }) => {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(x.value, [(index - 1) * step, index * step, (index + 1) * step], [0.93, 1, 0.93], Extrapolation.CLAMP) }],
    opacity: interpolate(x.value, [(index - 1) * step, index * step, (index + 1) * step], [0.7, 1, 0.7], Extrapolation.CLAMP),
  }));
  return <Animated.View style={[{ width }, style]}>{children}</Animated.View>;
});

const Dot = memo(({ index, x, step }) => {
  const style = useAnimatedStyle(() => {
    const input = [(index - 1) * step, index * step, (index + 1) * step];
    return {
      width: interpolate(x.value, input, [6, 22, 6], Extrapolation.CLAMP),
      opacity: interpolate(x.value, input, [0.35, 1, 0.35], Extrapolation.CLAMP),
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
});

export function AutoSlider({ data, renderItem, itemWidth, gap = 12, sidePad = 16, interval = 3500, keyExtractor }) {
  const x = useSharedValue(0);
  const listRef = useRef(null);
  const index = useRef(0);
  const pauseUntil = useRef(0);
  const n = data.length;
  const step = itemWidth + gap;
  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });

  useFocusEffect(useCallback(() => {
    if (n < 2) return undefined;
    const t = setInterval(() => {
      if (Date.now() < pauseUntil.current) return;
      const next = (index.current + 1) % n;
      index.current = next;
      listRef.current?.scrollToOffset({ offset: next * step, animated: true });
    }, interval);
    return () => clearInterval(t);
  }, [n, step, interval]));

  return (
    <View>
      <AnimatedList
        ref={listRef}
        data={data}
        horizontal
        keyExtractor={keyExtractor}
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: sidePad }}
        ItemSeparatorComponent={() => <View style={{ width: gap }} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => { pauseUntil.current = Infinity; }}
        onScrollEndDrag={() => { pauseUntil.current = Date.now() + 5000; }}
        onMomentumScrollEnd={(e) => { index.current = Math.round(e.nativeEvent.contentOffset.x / step); }}
        renderItem={({ item, index: i }) => (
          <Slide index={i} x={x} step={step} width={itemWidth}>{renderItem({ item, index: i, x, step })}</Slide>
        )}
      />
      {n > 1 ? <View style={styles.dots}>{data.map((d, i) => <Dot key={keyExtractor ? keyExtractor(d) : i} index={i} x={x} step={step} />)}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: 10 },
  dot: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
});
