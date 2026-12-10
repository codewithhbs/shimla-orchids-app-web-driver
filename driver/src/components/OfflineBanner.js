// Slim banner while the device is offline. NetInfo reports both "no connection" and "connected but no
// internet" (isInternetReachable === false), which is common on captive Wi-Fi.
import { Text, StyleSheet } from 'react-native';
import Animated, { SlideInUp, SlideOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useOnline } from '../hooks/useOnline';
import { colors } from '../theme';

export function OfflineBanner() {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <Animated.View entering={SlideInUp} exiting={SlideOutUp} pointerEvents="none" style={[styles.bar, { paddingTop: insets.top + 4 }]}>
      <Ionicons name="cloud-offline-outline" size={14} color="#fff" />
      <Text style={styles.text}>You are offline · showing saved data</Text>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 900, backgroundColor: colors.text, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 6 },
  text: { color: '#fff', fontSize: 12, fontWeight: '600' },
});
