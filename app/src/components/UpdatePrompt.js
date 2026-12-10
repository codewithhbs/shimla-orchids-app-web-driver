// UI for OTA updates: blocking card for mandatory updates, dismissible banner for optional ones.
import { useEffect } from 'react';
import { Modal, StyleSheet, Text, View, Pressable } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useOtaUpdates } from '../hooks/useOtaUpdates';
import { colors, radius, font, shadow } from '../theme';
import { Button } from './ui';
import { haptic } from '../lib/haptics';

export function UpdatePrompt() {
  const u = useOtaUpdates();
  const insets = useSafeAreaInsets();
  const force = u.mandatory || u.rollback;
  useEffect(() => { if (u.pending) haptic.light(); }, [u.pending]);

  if (!u.pending) return null;
  if (force) {
    return (
      <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={() => {}}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <View style={styles.icon}><Ionicons name="rocket-outline" size={32} color={colors.primary} /></View>
            <Text style={[font.h2, { textAlign: 'center' }]}>Update ready</Text>
            <Text style={[font.small, { textAlign: 'center', marginTop: 8, lineHeight: 18 }]}>{u.notes || 'An important update has been downloaded. The app will restart to apply it.'}</Text>
            <Button title="Restart now" onPress={u.restart} style={{ marginTop: 20, alignSelf: 'stretch' }} />
          </View>
        </View>
      </Modal>
    );
  }
  return (
    <Animated.View entering={SlideInDown.springify().damping(18)} exiting={SlideOutDown} style={[styles.banner, { bottom: insets.bottom + 76 }]}>
      <Ionicons name="sparkles" size={18} color={colors.accent} />
      <Text style={styles.bannerText} numberOfLines={2}>{u.notes || 'A new version is ready'}</Text>
      <Pressable onPress={u.restart} hitSlop={8}><Text style={styles.bannerBtn}>Restart</Text></Pressable>
      <Pressable onPress={u.dismiss} hitSlop={8}><Ionicons name="close" size={18} color="#fff" /></Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { backgroundColor: colors.bg, borderRadius: radius.xl, padding: 24, width: '100%', alignItems: 'center' },
  icon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  banner: { position: 'absolute', left: 16, right: 16, zIndex: 800, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.primaryDark, borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 12, ...shadow(3) },
  bannerText: { color: '#fff', flex: 1, fontSize: 13, fontWeight: '600' },
  bannerBtn: { color: colors.accent, fontWeight: '800', fontSize: 13 },
});
