// Shared UI primitives, Zepto-style. Same exports and props as before, so it's a drop-in replacement.
// Look: pink primary buttons with 12px corners (no pills), flat white cards with hairline borders,
// purple-tinted selected chips, square-ish steppers, soft grey skeletons. Self-contained palette (Z)
// + type scale (T): no dependency on ../theme.
import { memo, useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, Platform } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming, Easing } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { haptic } from '../lib/haptics';

// ---- Zepto-ish palette & type ------------------------------------------------------------
export const Z = {
  brand: '#1B8A3A',      // primary CTA / ADD / stepper (green)
  brandDark: '#0F5C26',
  brandSoft: '#E8F6EC',
  purple: '#0F4A24',     // strong accent, selected states, offer badge (deep green)
  purpleSoft: '#E3F2E8',
  text: '#1A1A1A',
  sub: '#6B7280',
  faint: '#A3A3AD',
  line: '#ECECF0',
  chip: '#F3F3F7',
  bg: '#F4F7F4',
  red: '#E53935',
  green: '#0C8A3F',
  skeleton: '#ECECF0',
};
const T = {
  h3: { fontSize: 17, fontWeight: '800', color: Z.text, letterSpacing: -0.2 },
  body: { fontSize: 14, color: Z.text },
  small: { fontSize: 12.5, color: Z.sub },
  label: { fontSize: 13, fontWeight: '700', color: Z.text },
};
const hair = StyleSheet.hairlineWidth * 2;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/* ---------- Pressable with a subtle spring scale (runs on the UI thread via Reanimated) ---------- */
export const Touch = memo(({ onPress, style, children, scale = 0.97, disabled, hapticType, ...rest }) => {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={() => { s.value = withSpring(scale, { damping: 20, stiffness: 400 }); }}
      onPressOut={() => { s.value = withSpring(1, { damping: 15, stiffness: 300 }); }}
      onPress={(e) => { if (hapticType) haptic[hapticType]?.(); onPress?.(e); }}
      android_ripple={rest.android_ripple}
      style={[style, a, disabled && { opacity: 0.5 }]}>
      {children}
    </AnimatedPressable>
  );
});

/* ---------- Buttons ---------- */
export const Button = memo(({ title, onPress, variant = 'primary', loading, disabled, icon, style, small, textStyle }) => {
  const v = BTN[variant];
  return (
    <Touch onPress={onPress} disabled={disabled || loading} hapticType="light" accessibilityRole="button"
      style={[styles.btn, small && styles.btnSmall, { backgroundColor: v.bg, borderColor: v.border }, style]}>
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <>
          {icon && <Ionicons name={icon} size={small ? 16 : 18} color={v.fg} />}
          <Text style={[styles.btnText, small && { fontSize: 13 }, { color: v.fg }, textStyle]}>{title}</Text>
        </>
      )}
    </Touch>
  );
});
const BTN = {
  primary: { bg: Z.brand, fg: '#fff', border: Z.brand },
  outline: { bg: Z.brandSoft, fg: Z.brand, border: Z.brand },
  soft: { bg: Z.purpleSoft, fg: Z.purple, border: Z.purpleSoft },
  danger: { bg: Z.red, fg: '#fff', border: Z.red },
  ghost: { bg: 'transparent', fg: Z.brand, border: 'transparent' },
  white: { bg: '#fff', fg: Z.purple, border: '#fff' },
  purple: { bg: Z.purple, fg: '#fff', border: Z.purple },
};

export const IconButton = memo(({ name, onPress, size = 22, color = Z.text, bg = '#fff', badge, style, label }) => (
  <Touch onPress={onPress} hapticType="tap" accessibilityLabel={label} hitSlop={8} style={[styles.iconBtn, { backgroundColor: bg }, style]}>
    <Ionicons name={name} size={size} color={color} />
    {badge ? <View style={styles.badge}><Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text></View> : null}
  </Touch>
));

/* ---------- Layout ---------- */
export const Card = ({ style, children, onPress }) => (onPress
  ? <Touch onPress={onPress} style={[styles.card, style]}>{children}</Touch>
  : <View style={[styles.card, style]}>{children}</View>);

export const Row = ({ style, children, gap = 8 }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;

export const SectionTitle = memo(({ title, action, onAction, style }) => (
  <Row style={[{ justifyContent: 'space-between', marginBottom: 12 }, style]}>
    <Text style={T.h3}>{title}</Text>
    {action ? (
      <Pressable onPress={onAction} hitSlop={8} style={styles.seeAll}>
        <Text style={styles.link}>{action}</Text>
        <Ionicons name="chevron-forward" size={13} color={Z.brand} />
      </Pressable>
    ) : null}
  </Row>
));

export const Divider = ({ style }) => <View style={[{ height: hair, backgroundColor: Z.line, marginVertical: 12 }, style]} />;

/* ---------- Badges & chips ---------- */
export const OffBadge = memo(({ percent, style }) => (percent > 0 ? (
  <View style={[styles.off, style]}><Text style={styles.offText}>{percent}% OFF</Text></View>
) : null));

export const Chip = memo(({ label, active, onPress, icon, style }) => (
  <Touch onPress={onPress} hapticType="tap" style={[styles.chip, active && styles.chipActive, style]}>
    {icon && <Ionicons name={icon} size={14} color={active ? Z.purple : Z.sub} />}
    <Text style={[styles.chipText, active && { color: Z.purple, fontWeight: '800' }]}>{label}</Text>
  </Touch>
));

export const Radio = ({ on }) => (
  <View style={[styles.radio, on && { borderColor: Z.brand }]}>{on && <View style={styles.radioDot} />}</View>
);

/* ---------- Inputs ---------- */
export const Input = memo(({ label, error, left, right, style, inputStyle, ...props }) => (
  <View style={style}>
    {label ? <Text style={[T.label, { marginBottom: 6 }]}>{label}</Text> : null}
    <View style={[styles.input, error && { borderColor: Z.red, backgroundColor: '#FFF6F6' }]}>
      {left}
      <TextInput placeholderTextColor={Z.faint} selectionColor={Z.brand} style={[styles.inputText, inputStyle]} {...props} />
      {right}
    </View>
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>
));

/* ---------- Quantity stepper (matches the ADD → stepper on product cards) ---------- */
export const QtyStepper = memo(({ value, onChange, max = 50, small, style }) => (
  <View style={[styles.stepper, small && styles.stepperSmall, style]}>
    <Pressable hitSlop={6} onPress={() => onChange(value - 1)} style={styles.stepBtn} accessibilityLabel="Decrease">
      <Ionicons name={value === 1 ? 'trash-outline' : 'remove'} size={small ? 14 : 16} color="#fff" />
    </Pressable>
    <Text style={[styles.stepVal, small && { fontSize: 13, minWidth: 18 }]}>{value}</Text>
    <Pressable hitSlop={6} disabled={value >= max} onPress={() => onChange(value + 1)} style={[styles.stepBtn, value >= max && { opacity: 0.4 }]} accessibilityLabel="Increase">
      <Ionicons name="add" size={small ? 14 : 16} color="#fff" />
    </Pressable>
  </View>
));

/* ---------- Loading / empty / error ---------- */
export function Skeleton({ width = '100%', height = 16, radius: r = 8, style }) {
  const o = useSharedValue(0.5);
  useEffect(() => { o.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }), -1, true); }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: Z.skeleton }, a, style]} />;
}

export const Loader = ({ style }) => <View style={[styles.center, style]}><ActivityIndicator size="large" color={Z.brand} /></View>;

export const EmptyState = memo(({ icon = 'basket-outline', title, text, action, onAction, style }) => (
  <View style={[styles.empty, style]}>
    <View style={styles.emptyIcon}><Ionicons name={icon} size={44} color={Z.brand} /></View>
    <Text style={[T.h3, { textAlign: 'center' }]}>{title}</Text>
    {text ? <Text style={[T.small, { textAlign: 'center', marginTop: 6, lineHeight: 18 }]}>{text}</Text> : null}
    {action ? <Button title={action} onPress={onAction} style={{ marginTop: 20, alignSelf: 'stretch' }} /> : null}
  </View>
));

export const ErrorState = memo(({ message, onRetry, style }) => (
  <EmptyState style={style} icon={message === 'No internet connection' ? 'cloud-offline-outline' : 'alert-circle-outline'}
    title={message === 'No internet connection' ? 'You are offline' : 'Something went wrong'}
    text={message === 'No internet connection' ? 'Check your connection and try again.' : message} action={onRetry ? 'Try again' : null} onAction={onRetry} />
));

/* ---------- Bill rows ---------- */
export const BillRow = ({ label, value, bold, color, style }) => (
  <Row style={[{ justifyContent: 'space-between', marginVertical: 5 }, style]}>
    <Text style={[bold ? T.h3 : T.body, { color: bold ? Z.text : Z.sub }, bold && { fontSize: 16 }]}>{label}</Text>
    <Text style={[bold ? T.h3 : T.body, { fontWeight: bold ? '800' : '600' }, color && { color }, bold && { fontSize: 16 }]}>{value}</Text>
  </Row>
);

export const styles = StyleSheet.create({
  btn: { height: 52, borderRadius: 12, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  btnSmall: { height: 38, borderRadius: 10, paddingHorizontal: 14 },
  btnText: { fontSize: 15.5, fontWeight: '800', letterSpacing: 0.2 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: hair, borderColor: Z.line },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: Z.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: '#fff' },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: hair, borderColor: Z.line },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  link: { color: Z.brand, fontWeight: '800', fontSize: 13 },
  off: { backgroundColor: Z.purple, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  offText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: Z.line },
  chipActive: { backgroundColor: Z.purpleSoft, borderColor: Z.purple },
  chipText: { fontSize: 13, fontWeight: '600', color: Z.sub },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Z.faint, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: Z.brand },
  input: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Z.bg, borderRadius: 12, borderWidth: 1, borderColor: Z.line, paddingHorizontal: 14, minHeight: 52 },
  inputText: { flex: 1, fontSize: 15, color: Z.text, paddingVertical: Platform.OS === 'ios' ? 14 : 10 },
  error: { color: Z.red, fontSize: 12, marginTop: 4, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Z.brand, borderRadius: 8, height: 38, minWidth: 84, paddingHorizontal: 4 },
  stepperSmall: { height: 32, minWidth: 78 },
  stepBtn: { width: 28, height: 30, alignItems: 'center', justifyContent: 'center' },
  stepVal: { color: '#fff', fontWeight: '800', fontSize: 15, minWidth: 22, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 32, flexGrow: 1 },
  emptyIcon: { width: 96, height: 96, borderRadius: 48, backgroundColor: Z.brandSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
});