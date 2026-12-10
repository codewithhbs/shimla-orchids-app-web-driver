// Live Tracking: full-screen map with the rider gliding in real time, route, ETA bubble and driver card.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { IconButton, Row } from '../../../components/ui';
import { TrackMap } from '../../../components/TrackMap';
import { DriverCard } from '../../../components/DriverCard';
import { useLiveTrack } from '../../../hooks/useLiveTrack';
import { colors, font, radius, shadow } from '../../../theme';

// Pulsing dot = fresh fix in the last 30 s; otherwise "last seen" so a stale map is never mistaken for live
function LiveChip({ lastAt }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  const pulse = useSharedValue(1);
  useEffect(() => { pulse.value = withRepeat(withTiming(0.25, { duration: 800 }), -1, true); }, [pulse]);
  const dot = useAnimatedStyle(() => ({ opacity: pulse.value }));
  if (!lastAt) return null;
  const secs = Math.round((Date.now() - lastAt) / 1000);
  const live = secs < 30;
  return (
    <View style={styles.chip}>
      <Animated.View style={[styles.dot, { backgroundColor: live ? '#22A447' : colors.faint }, live && dot]} />
      <Text style={[font.small, { color: colors.text, fontWeight: '700' }]}>{live ? 'Live' : `Updated ${secs < 90 ? `${secs}s` : `${Math.round(secs / 60)}m`} ago`}</Text>
    </View>
  );
}

export default function Live() {
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { track, order, driverLoc, dest, route, lastAt } = useLiveTrack(id, { withRoute: true });
  const mins = route?.durationSeconds ? Math.max(1, Math.round(route.durationSeconds / 60)) : null;
  const km = route?.distanceMeters ? (route.distanceMeters / 1000).toFixed(1) : null;
  const status = track.data?.status || order.data?.order?.status;

  // Delivered while watching: go to the order page instead of a frozen map
  useEffect(() => { if (status === 'delivered') router.replace(`/order/${id}`); }, [status, id]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="dark" />
      <TrackMap driver={driverLoc} dest={dest} polyline={route?.polyline} style={StyleSheet.absoluteFill} bottomInset={240 + insets.bottom} />
      <View style={[styles.top, { top: insets.top + 8 }]}>
        <IconButton name="arrow-back" onPress={() => router.back()} label="Back" />
        {mins && (
          <View style={styles.eta}>
            <Ionicons name="time" size={16} color={colors.primary} />
            <Text style={font.label}>{status === 'out_for_delivery' && track.data?.driver && mins <= 1 ? 'Arriving now' : `${mins} min${mins > 1 ? 's' : ''} away`}{km ? ` · ${km} km` : ''}</Text>
          </View>
        )}
        <View style={{ flex: 1 }} />
        <LiveChip lastAt={driverLoc ? lastAt : null} />
      </View>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        {!driverLoc && <Text style={[font.small, styles.hint]}>Live location appears once the partner picks up your order.</Text>}
        <DriverCard driver={track.data?.driver} />
        {!track.data?.driver && <Row style={{ justifyContent: 'center' }}><Text style={font.small}>Waiting for a delivery partner…</Text></Row>}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  eta: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, ...shadow(2) },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, ...shadow(2) },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bottom: { position: 'absolute', left: 16, right: 16, bottom: 0 },
  hint: { textAlign: 'center', marginBottom: 10, backgroundColor: '#fff', alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, overflow: 'hidden' },
});
