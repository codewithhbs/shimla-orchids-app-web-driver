// Lightweight global toast (no extra dependency). Call `toast('Saved')` from anywhere, even outside React.
import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../theme';

const useToast = create(() => ({ item: null }));
let timer;
export function toast(text, type = 'info') {
  clearTimeout(timer);
  useToast.setState({ item: { text, type, id: Date.now() } });
  timer = setTimeout(() => useToast.setState({ item: null }), 2600);
}

const ICON = { info: 'information-circle', success: 'checkmark-circle', error: 'alert-circle' };
const BG = { info: colors.text, success: colors.primary, error: colors.red };

export function ToastHost() {
  const item = useToast((s) => s.item);
  const insets = useSafeAreaInsets();
  useEffect(() => () => clearTimeout(timer), []);
  if (!item) return null;
  return (
    <Animated.View key={item.id} entering={FadeInUp.springify().damping(18)} exiting={FadeOutUp.duration(180)}
      pointerEvents="none" style={[styles.toast, { top: insets.top + 8, backgroundColor: BG[item.type] }]}>
      <Ionicons name={ICON[item.type]} size={18} color="#fff" />
      <Text style={styles.text} numberOfLines={3}>{item.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', left: 16, right: 16, zIndex: 1000, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.md, ...shadow(3) },
  text: { color: '#fff', fontSize: 14, fontWeight: '600', flex: 1 },
});
