// Track Your Order: arriving banner, delivery OTP, timeline, driver card, mini map → live map.
import { ScrollView, StyleSheet, Text, View, Pressable, RefreshControl } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen, Header } from '../../../components/Screen';
import { Card, Skeleton, ErrorState, Row } from '../../../components/ui';
import { Timeline } from '../../../components/Timeline';
import { DriverCard } from '../../../components/DriverCard';
import { TrackMap } from '../../../components/TrackMap';
import { useLiveTrack } from '../../../hooks/useLiveTrack';
import { errMsg } from '../../../api/client';
import { timeOnly, STATUS_LABEL } from '../../../lib/format';
import { colors, font, radius } from '../../../theme';

const FLOW = [
  ['placed', 'Order Placed', 'We have received your order'],
  ['accepted', 'Order Confirmed', 'Store accepted your order'],
  ['processing', 'Packing', 'Your items are being packed fresh'],
  ['out_for_delivery', 'Out for Delivery', 'Delivery partner is on the way'],
  ['delivered', 'Delivered', 'Enjoy your fresh produce!'],
];
const RANK = { pending_payment: -1, placed: 0, accepted: 1, processing: 2, ready: 2, out_for_delivery: 3, delivered: 4, completed: 4 };

export default function Track() {
  const { id } = useLocalSearchParams();
  const { track, order, driverLoc, dest } = useLiveTrack(id);
  const t = track.data;
  if (track.error && !t) return <Screen><Header title="Track Order" /><ErrorState message={errMsg(track.error)} onRetry={track.refresh} /></Screen>;
  if (!t) return <Screen><Header title="Track Order" /><View style={{ padding: 16, gap: 12 }}><Skeleton height={110} radius={18} /><Skeleton height={260} radius={18} /></View></Screen>;

  const rank = RANK[t.status] ?? -1;
  const at = (st) => [...(t.history || [])].reverse().find((h) => h.status === st)?.at;
  const steps = t.status === 'cancelled'
    ? [{ key: 'placed', title: 'Order Placed', done: true }, { key: 'c', title: 'Cancelled', sub: timeOnly(at('cancelled')), done: true }]
    : FLOW.map(([k, title, sub], i) => ({ key: k, title, sub: at(k) ? `${sub} · ${timeOnly(at(k))}` : sub, done: i <= rank, active: i === rank + 1 }));
  const eta = t.deliveryTime?.to ? `${timeOnly(t.deliveryTime.from)} – ${timeOnly(t.deliveryTime.to)}` : '30–45 mins';
  const o = order.data?.order;

  return (
    <Screen>
      <Header title="Track Your Order" subtitle={o ? `#${o.number}` : undefined} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={track.refreshing} onRefresh={track.refresh} tintColor={colors.primary} colors={[colors.primary]} />}>
        <LinearGradient colors={[colors.primary, '#2F7A43']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroSmall}>{rank >= 4 ? 'Delivered' : t.status === 'cancelled' ? 'Order cancelled' : 'Arriving'}</Text>
            <Text style={styles.heroBig}>{rank >= 4 || t.status === 'cancelled' ? STATUS_LABEL[t.status] : eta}</Text>
          </View>
          <Ionicons name={rank >= 4 ? 'checkmark-done-circle' : 'bicycle'} size={56} color={colors.accent} />
        </LinearGradient>

        {t.deliveryOtp && (
          <Card style={styles.otp}>
            <Ionicons name="key" size={20} color={colors.primary} />
            <Text style={[font.label, { flex: 1 }]}>Share this OTP with the delivery partner</Text>
            <Text style={styles.otpCode}>{t.deliveryOtp}</Text>
          </Card>
        )}

        <Card><Timeline steps={steps} /></Card>
        <DriverCard driver={t.driver} />

        {(driverLoc || dest) && rank < 4 && t.status !== 'cancelled' && (
          <Pressable onPress={() => router.push(`/order/live/${id}`)} style={styles.mini}>
            <TrackMap driver={driverLoc} dest={dest} interactive={false} style={StyleSheet.absoluteFill} />
            <View style={styles.liveBtn}><Row gap={6}><Ionicons name="expand" size={16} color="#fff" /><Text style={styles.liveText}>View Live Map</Text></Row></View>
          </Pressable>
        )}
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: 18, flexDirection: 'row', alignItems: 'center' },
  heroSmall: { color: '#DDEBD9', fontSize: 13, fontWeight: '700' },
  heroBig: { color: '#fff', fontSize: 24, fontWeight: '900', marginTop: 4 },
  otp: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.accentSoft },
  otpCode: { fontSize: 22, fontWeight: '900', letterSpacing: 4, color: colors.primary },
  mini: { height: 180, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.line },
  liveBtn: { position: 'absolute', bottom: 12, alignSelf: 'center', backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill },
  liveText: { color: '#fff', fontWeight: '800', fontSize: 13 },
});
