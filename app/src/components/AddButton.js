// Zepto-style ADD control: outlined "ADD" that morphs into a green  – qty +  stepper.
// Every "+" triggers the fly-to-cart bubble. Multi-variant products open the weight sheet instead.
import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../theme';
import { useCart } from '../store/cart';
import { flyFromRef } from '../lib/fly';
import { firstVariant, lineOf } from '../lib/product';
import { openWeightSheet } from './WeightSheet';

export const AddButton = memo(({ product }) => {
  const v = firstVariant(product);
  const n = product.variants?.length || 0;
  const multi = n > 1;
  const qty = useCart((s) => (v ? s.qty[String(v._id)] || 0 : 0));
  const total = useCart((s) => (product.variants || []).reduce((a, x) => a + (s.qty[String(x._id)] || 0), 0));
  const setQty = useCart((s) => s.setQty);
  const ref = useRef(null);
  const pop = useSharedValue(1);
  const prev = useRef(total);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  // Little bounce whenever this product's cart count changes
  useEffect(() => {
    if (total !== prev.current) pop.value = withSequence(withTiming(1.12, { duration: 90 }), withSpring(1, { damping: 9, stiffness: 320 }));
    prev.current = total;
  }, [total, pop]);

  if (!v || v.available <= 0) return <View style={styles.oos}><Text style={styles.oosText}>Out of stock</Text></View>;

  const img = product.images?.[0];
  const max = Math.min(50, v.available);
  const add = () => {
    if (multi) { openWeightSheet(product); return; }
    setQty(v._id, 1, lineOf(product, v));
    flyFromRef(ref, img);
  };
  const plus = () => { setQty(v._id, qty + 1, lineOf(product, v)); flyFromRef(ref, img); };
  const minus = () => setQty(v._id, qty - 1, lineOf(product, v));
  const stepper = qty > 0 && !multi;
  const filled = multi && total > 0;

  return (
    <Animated.View style={[styles.wrap, popStyle]}>
      <View ref={ref} collapsable={false} style={styles.fill}>
        {stepper ? (
          <View style={styles.stepper}>
            <Pressable hitSlop={8} onPress={minus} style={styles.sBtn} accessibilityLabel="Decrease"><Ionicons name="remove" size={18} color="#fff" /></Pressable>
            <Text style={styles.qty}>{qty}</Text>
            <Pressable hitSlop={8} disabled={qty >= max} onPress={plus} style={[styles.sBtn, qty >= max && { opacity: 0.4 }]} accessibilityLabel="Increase"><Ionicons name="add" size={18} color="#fff" /></Pressable>
          </View>
        ) : (
          <Pressable onPress={add} accessibilityLabel={`Add ${product.name}`} style={[styles.add, filled && styles.addOn]}>
            <Text style={[styles.addText, filled && { color: '#fff' }]}>ADD</Text>
            {multi ? <Text style={[styles.opts, filled && { color: '#DCFCE7' }]}>{n} options</Text> : null}
            {filled ? <View style={styles.badge}><Text style={styles.badgeText}>{total}</Text></View> : null}
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { width: 82, height: 38 },
  fill: { flex: 1 },
  add: { flex: 1, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', ...shadow(1) },
  addOn: { backgroundColor: colors.primary },
  addText: { color: colors.primary, fontWeight: '900', fontSize: 14, letterSpacing: 0.6 },
  opts: { color: colors.primary, fontSize: 8.5, fontWeight: '700', marginTop: -1 },
  badge: { position: 'absolute', top: -8, right: -6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: '#fff' },
  badgeText: { fontSize: 9, fontWeight: '900', color: colors.text },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.primary, borderRadius: radius.sm, paddingHorizontal: 2, ...shadow(1) },
  sBtn: { width: 28, height: 34, alignItems: 'center', justifyContent: 'center' },
  qty: { color: '#fff', fontWeight: '900', fontSize: 15, minWidth: 18, textAlign: 'center' },
  oos: { height: 30, paddingHorizontal: 10, borderRadius: radius.sm, backgroundColor: colors.redSoft, alignItems: 'center', justifyContent: 'center' },
  oosText: { color: colors.red, fontSize: 10, fontWeight: '800' },
});
