// Shared UI primitives. All are memoised and take plain props so lists don't re-render them needlessly.
import { memo, useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, Platform } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming, Easing } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, font, shadow } from '../theme';
import { haptic } from '../lib/haptics';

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
      // Android ripple gives native touch feedback in addition to the scale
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
  primary: { bg: colors.primary, fg: '#fff', border: colors.primary },
  outline: { bg: 'transparent', fg: colors.primary, border: colors.primary },
  soft: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoft },
  danger: { bg: colors.red, fg: '#fff', border: colors.red },
  ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
  white: { bg: '#fff', fg: colors.primary, border: '#fff' },
};

export const IconButton = memo(({ name, onPress, size = 22, color = colors.text, bg = colors.card, badge, style, label }) => (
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
    <Text style={font.h3}>{title}</Text>
    {action ? <Pressable onPress={onAction} hitSlop={8}><Text style={styles.link}>{action}</Text></Pressable> : null}
  </Row>
));

export const Divider = ({ style }) => <View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.line, marginVertical: 12 }, style]} />;

/* ---------- Badges & chips ---------- */
export const OffBadge = memo(({ percent, style }) => (percent > 0 ? (
  <View style={[styles.off, style]}><Text style={styles.offText}>{percent}% OFF</Text></View>
) : null));

export const Chip = memo(({ label, active, onPress, icon, style }) => (
  <Touch onPress={onPress} hapticType="tap" style={[styles.chip, active && styles.chipActive, style]}>
    {icon && <Ionicons name={icon} size={14} color={active ? '#fff' : colors.text} />}
    <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
  </Touch>
));

export const Radio = ({ on }) => (
  <View style={[styles.radio, on && { borderColor: colors.primary }]}>{on && <View style={styles.radioDot} />}</View>
);

/* ---------- Inputs ---------- */
export const Input = memo(({ label, error, left, right, style, inputStyle, ...props }) => (
  <View style={style}>
    {label ? <Text style={[font.label, { marginBottom: 6 }]}>{label}</Text> : null}
    <View style={[styles.input, error && { borderColor: colors.red }]}>
      {left}
      <TextInput placeholderTextColor={colors.faint} style={[styles.inputText, inputStyle]} {...props} />
      {right}
    </View>
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>
));

/* ---------- Quantity stepper ---------- */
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
  // Shimmer via opacity pulse on the UI thread: cheap, works the same on iOS and Android
  const o = useSharedValue(0.5);
  useEffect(() => { o.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }), -1, true); }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: '#ECE6D6' }, a, style]} />;
}

export const Loader = ({ style }) => <View style={[styles.center, style]}><ActivityIndicator size="large" color={colors.primary} /></View>;

export const EmptyState = memo(({ icon = 'leaf-outline', title, text, action, onAction, style }) => (
  <View style={[styles.empty, style]}>
    <View style={styles.emptyIcon}><Ionicons name={icon} size={44} color={colors.primary} /></View>
    <Text style={[font.h3, { textAlign: 'center' }]}>{title}</Text>
    {text ? <Text style={[font.small, { textAlign: 'center', marginTop: 6, lineHeight: 18 }]}>{text}</Text> : null}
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
    <Text style={[bold ? font.h3 : font.body, { color: bold ? colors.text : colors.muted }, bold && { fontSize: 16 }]}>{label}</Text>
    <Text style={[bold ? font.h3 : font.body, color && { color }, bold && { fontSize: 16 }]}>{value}</Text>
  </Row>
);

export const styles = StyleSheet.create({
  btn: { height: 52, borderRadius: radius.pill, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  btnSmall: { height: 38, paddingHorizontal: 14 },
  btnText: { fontSize: 16, fontWeight: '700' },
  iconBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', ...shadow(1) },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: colors.bg },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, ...shadow(1) },
  link: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  off: { backgroundColor: colors.red, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  offText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.primary },
  input: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, minHeight: 52 },
  inputText: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: Platform.OS === 'ios' ? 14 : 10 },
  error: { color: colors.red, fontSize: 12, marginTop: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, height: 38, paddingHorizontal: 4 },
  stepperSmall: { height: 32 },
  stepBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  stepVal: { color: '#fff', fontWeight: '800', fontSize: 15, minWidth: 22, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 32, flexGrow: 1 },
  emptyIcon: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
});
