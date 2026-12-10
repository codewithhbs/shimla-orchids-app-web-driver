// Full-screen "New order!" card. Rendered inside a native <Modal> (its own window), NOT as an absolute
// overlay in the root view, so showing it can never push the tab bar / layout underneath around.
// Rings until the rider acts; after 60 s the sound stops but the order stays until accepted/denied.
// Responsive: sizes scale with screen width/height; content is capped and centred on tablets.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, PixelRatio, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import Animated, { FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useIncoming } from '../store/incoming';
import { usePosition, setActiveOrder } from '../lib/tracking';
import { startRinging, stopRinging } from '../lib/ringer';
import { get as apiGet, post, errMsg } from '../api/client';
import { pt } from '../lib/links';
import { distance } from '../lib/geo';
import { rupees, shortId } from '../lib/format';
import { haptic } from '../lib/haptics';
import { useInsets } from '../hooks/useInsets';
import { toast } from './Toast';
import { SwipeButton } from './SwipeButton';
import { DriverAlert } from '../../modules/driver-alert';

const DARK = '#121714';
const PANEL = '#1B221E';
const LINE = '#2C3530';
const GREEN = '#2DB84C';
const RING_FOR = 60000;
const MAX_W = 480;
const REASONS = ['Too far away', 'Vehicle issue', 'Already on another delivery', 'Going offline', 'Other'];

const km = (m) => (m == null ? '—' : `${(m / 1000).toFixed(1)} km`);
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

// Road distance via backend (Google Routes) with straight-line × 1.3 fallback
async function roadMeters(from, to) {
  if (!from || !to) return null;
  try {
    const { data } = await apiGet('/maps/distance', { fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng });
    return { m: data.distanceMeters, s: data.durationSeconds };
  } catch { return { m: distance(from, to) * 1.3, s: null }; }
}

function useResponsive() {
  const { width, height } = useWindowDimensions();
  return useMemo(() => {
    const scale = clamp(Math.min(width / 375, height / 780), 0.82, 1.12);
    const s = (n) => PixelRatio.roundToNearestPixel(n * scale);
    const map = Math.round(clamp(Math.min(width * 0.42, height * 0.2), 100, 190));
    return { s, map, styles: makeStyles(s, map) };
  }, [width, height]);
}

function Pulse({ style }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false); }, [v]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: 1 + v.value * 0.22 }], opacity: 1 - v.value }));
  return <Animated.View pointerEvents="none" style={[style, anim]} />;
}

function Card({ d, queueLen }) {
  const insets = useInsets();
  const { s, map, styles } = useResponsive();
  const me = usePosition((st) => st.pos);
  const [trip, setTrip] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deny, setDeny] = useState(false);
  const [ringing, setRinging] = useState(false);

  const store = pt(d?.store?.location);
  const drop = pt(d?.order?.addressSnapshot?.location);

  // Ring + keep screen on + show over lock screen while the card is up
  useEffect(() => {
    startRinging(); setRinging(true);
    activateKeepAwakeAsync('incoming').catch(() => {});
    DriverAlert.setShowOnLockScreen(true);
    const t = setTimeout(() => { stopRinging(); setRinging(false); }, RING_FOR);
    return () => { clearTimeout(t); stopRinging(); setRinging(false); Promise.resolve(deactivateKeepAwake('incoming')).catch(() => {}); DriverAlert.setShowOnLockScreen(false); };
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([roadMeters(me, store), roadMeters(store, drop)]).then(([a, b]) => live && setTrip({ pickup: a, drop: b }));
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const region = useMemo(() => {
    const pts = [store, drop, me].filter(Boolean);
    if (!pts.length) return null;
    const lats = pts.map((p) => p.lat); const lngs = pts.map((p) => p.lng);
    const pad = 1.6;
    return {
      latitude: (Math.min(...lats) + Math.max(...lats)) / 2, longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
      latitudeDelta: Math.max((Math.max(...lats) - Math.min(...lats)) * pad, 0.01), longitudeDelta: Math.max((Math.max(...lngs) - Math.min(...lngs)) * pad, 0.01),
    };
  }, [Boolean(me)]); // eslint-disable-line react-hooks/exhaustive-deps

  const accept = useCallback(async (reset) => {
    setBusy(true); stopRinging(); setRinging(false);
    try {
      await post(`/deliveries/${d._id}/accept`);
      setActiveOrder(d.order?._id);
      useIncoming.getState().remove(d._id);
      router.push(`/delivery/${d._id}`);
    } catch (e) {
      toast(errMsg(e), 'error'); reset?.();
      useIncoming.getState().refresh(); // reassigned / cancelled meanwhile
    } finally { setBusy(false); }
  }, [d]);

  const reject = async (reason) => {
    setBusy(true); stopRinging(); setRinging(false);
    try {
      await post(`/deliveries/${d._id}/reject`, { reason });
      useIncoming.getState().remove(d._id);
      toast('Order declined');
    } catch (e) { toast(errMsg(e), 'error'); useIncoming.getState().refresh(); } finally { setBusy(false); setDeny(false); }
  };

  const o = d.order || {};
  const cod = o.paymentMethod === 'cod';
  const pickupMins = trip?.pickup?.s ? Math.max(1, Math.round(trip.pickup.s / 60)) : null;
  const total = trip?.pickup && trip?.drop ? (trip.pickup.m || 0) + (trip.drop.m || 0) : null;
  const items = (o.items || []).reduce((n, i) => n + (i.quantity || 1), 0);

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + s(8), paddingBottom: insets.bottom + s(12), paddingLeft: insets.left + s(14), paddingRight: insets.right + s(14) }]}>
      <View style={[styles.column, styles.topRow]}>
        <View style={styles.newTag}>
          <View style={styles.newDot} />
          <Text style={styles.newTagText}>NEW ORDER</Text>
          {queueLen > 1 ? <Text style={styles.more}>  +{queueLen - 1} waiting</Text> : null}
        </View>
        <Pressable onPress={() => { haptic.tap(); setDeny(true); }} style={styles.deny} disabled={busy} hitSlop={10} accessibilityRole="button" accessibilityLabel="Deny order">
          <Ionicons name="close" size={s(14)} color="#fff" /><Text style={styles.denyText}>Deny</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.column} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} bounces={false}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.mapRing}>
          {ringing && <Pulse style={styles.pulse} />}
          <View style={styles.mapClip}>
            {region ? (
              <MapView key={`${d._id}-${map}`} style={StyleSheet.absoluteFill} provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined} liteMode initialRegion={region}
                scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false} pointerEvents="none">
                {store && <Marker coordinate={{ latitude: store.lat, longitude: store.lng }} pinColor="#555" />}
                {drop && <Marker coordinate={{ latitude: drop.lat, longitude: drop.lng }} pinColor="#E53935" />}
                {me && <Marker coordinate={{ latitude: me.lat, longitude: me.lng }} pinColor="#1E6FD9" />}
              </MapView>
            ) : <MaterialCommunityIcons name="moped" size={map * 0.3} color="#888" />}
          </View>
        </Animated.View>

        <Text style={styles.title} maxFontSizeMultiplier={1.2}>{shortId(o.number)}</Text>
        <View style={styles.chips}>
          <View style={styles.chip}><Ionicons name="basket-outline" size={s(13)} color="#BFC9C2" /><Text style={styles.chipText}>{items} item{items === 1 ? '' : 's'}</Text></View>
          <View style={[styles.chip, cod && styles.chipCod]}>
            <Ionicons name={cod ? 'cash-outline' : 'checkmark-circle-outline'} size={s(13)} color={cod ? '#FFB4AE' : '#9BE3AE'} />
            <Text style={[styles.chipText, { color: cod ? '#FFB4AE' : '#9BE3AE' }]}>{cod ? `Collect ${rupees(o.total)}` : 'Prepaid'}</Text>
          </View>
        </View>

        <View style={styles.dist}>
          <View style={styles.distCell}>
            <Text style={styles.caps}>TRIP</Text>
            <Text style={styles.big} maxFontSizeMultiplier={1.2}>{total != null ? km(total) : trip ? '—' : '…'}</Text>
          </View>
          <View style={[styles.distCell, styles.cellLine]}>
            <Text style={styles.caps}>TO STORE</Text>
            <Text style={styles.val} maxFontSizeMultiplier={1.2}>{trip ? km(trip.pickup?.m) : '…'}</Text>
          </View>
          <View style={[styles.distCell, styles.cellLine]}>
            <Text style={styles.caps}>TO CUSTOMER</Text>
            <Text style={styles.val} maxFontSizeMultiplier={1.2}>{trip ? km(trip.drop?.m) : '…'}</Text>
          </View>
        </View>

        <View style={styles.stops}>
          <View style={styles.stopRow}>
            <View style={styles.rail}><View style={[styles.dot, { backgroundColor: '#fff' }]} /><View style={styles.railLine} /></View>
            <View style={{ flex: 1, paddingBottom: s(14) }}>
              <Text style={styles.caps}>PICKUP{pickupMins ? ` · ${pickupMins} MIN AWAY` : ''}</Text>
              <Text style={styles.storeName} numberOfLines={2} maxFontSizeMultiplier={1.3}>{d.store?.name}</Text>
              <Text style={styles.addr} numberOfLines={2} maxFontSizeMultiplier={1.3}>{d.store?.address}</Text>
            </View>
          </View>
          <View style={styles.stopRow}>
            <View style={styles.rail}><View style={[styles.dot, { backgroundColor: '#FF6B63' }]} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.caps}>DELIVER TO</Text>
              <Text style={styles.addr} numberOfLines={3} maxFontSizeMultiplier={1.3}>
                {o.addressSnapshot?.line1 || 'Address on next screen'}{o.addressSnapshot?.pincode ? ` - ${o.addressSnapshot.pincode}` : ''}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.column}>
        <SwipeButton label="Swipe to accept" onComplete={accept} loading={busy} color={GREEN} />
      </View>

      {deny ? (
        <Animated.View entering={FadeIn.duration(150)} style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDeny(false)} accessibilityLabel="Close" />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + s(14) }]}>
            <Text style={styles.sheetTitle}>Why are you denying?</Text>
            <ScrollView bounces={false} style={styles.reasons}>
              {REASONS.map((r) => (
                <Pressable key={r} disabled={busy} onPress={() => reject(r)} accessibilityRole="button" style={({ pressed }) => [styles.reason, pressed && styles.pressed]}>
                  <Text style={styles.reasonText}>{r}</Text><Ionicons name="chevron-forward" size={s(16)} color="#888" />
                </Pressable>
              ))}
            </ScrollView>
            <Pressable onPress={() => setDeny(false)} style={styles.cancel} accessibilityRole="button"><Text style={styles.cancelText}>Keep order</Text></Pressable>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

export function IncomingOrder() {
  const queue = useIncoming((st) => st.queue);
  const d = queue[0];
  return (
    <Modal visible={Boolean(d)} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent
      onRequestClose={() => {}} /* back button does nothing: the rider must accept or deny */>
      {/* A Modal is a separate window, so it needs its own insets provider */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {d ? <Card key={d._id} d={d} queueLen={queue.length} /> : null}
      </SafeAreaProvider>
    </Modal>
  );
}

function makeStyles(s, map) {
  const ring = map + 12;
  return StyleSheet.create({
    wrap: { flex: 1, backgroundColor: DARK },
    column: { width: '100%', maxWidth: MAX_W, alignSelf: 'center' },
    topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: s(34) },
    newTag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(45,184,76,0.15)', paddingHorizontal: s(10), paddingVertical: s(6), borderRadius: 20 },
    newDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: GREEN },
    newTagText: { color: '#9BE3AE', fontWeight: '800', fontSize: s(11.5), letterSpacing: 0.8 },
    more: { color: '#F4B63F', fontWeight: '700', fontSize: s(11.5) },
    deny: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E53945', paddingHorizontal: s(12), paddingVertical: s(7), borderRadius: 20 },
    denyText: { color: '#fff', fontWeight: '700', fontSize: s(13) },
    content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: s(10) },
    mapRing: { width: ring, height: ring, borderRadius: ring / 2, borderWidth: 3, borderColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    mapClip: { width: map, height: map, borderRadius: map / 2, overflow: 'hidden', backgroundColor: '#2A2A2C', alignItems: 'center', justifyContent: 'center' },
    pulse: { position: 'absolute', width: ring, height: ring, borderRadius: ring / 2, borderWidth: 3, borderColor: GREEN },
    title: { color: '#fff', fontSize: s(30), fontWeight: '900', marginTop: s(14), letterSpacing: -0.5 },
    chips: { flexDirection: 'row', gap: s(8), marginTop: s(6), marginBottom: s(14) },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: PANEL, paddingHorizontal: s(10), paddingVertical: s(6), borderRadius: 20, borderWidth: 1, borderColor: LINE },
    chipCod: { backgroundColor: 'rgba(229,57,69,0.14)', borderColor: 'rgba(229,57,69,0.35)' },
    chipText: { color: '#BFC9C2', fontSize: s(12), fontWeight: '700' },
    dist: { alignSelf: 'stretch', flexDirection: 'row', backgroundColor: PANEL, borderRadius: 14, borderWidth: 1, borderColor: LINE, marginBottom: s(10) },
    distCell: { flex: 1, alignItems: 'center', paddingVertical: s(10), gap: 2 },
    cellLine: { borderLeftWidth: 1, borderLeftColor: LINE },
    big: { color: '#fff', fontSize: s(18), fontWeight: '900' },
    val: { color: '#fff', fontSize: s(15), fontWeight: '800', marginTop: s(2) },
    stops: { alignSelf: 'stretch', backgroundColor: PANEL, borderRadius: 14, borderWidth: 1, borderColor: LINE, padding: s(14) },
    stopRow: { flexDirection: 'row', gap: s(12) },
    rail: { alignItems: 'center', width: 12, paddingTop: 3 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    railLine: { flex: 1, width: 2, backgroundColor: LINE, marginTop: 4, borderRadius: 1 },
    caps: { color: '#8C978F', fontSize: s(10.5), fontWeight: '800', letterSpacing: 0.6 },
    storeName: { color: '#fff', fontSize: s(16), fontWeight: '800', marginTop: s(3) },
    addr: { color: '#D5DBD7', fontSize: s(12.5), marginTop: 2, lineHeight: s(18) },
    backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
    sheet: { width: '100%', maxWidth: MAX_W, maxHeight: '85%', backgroundColor: '#242B27', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: s(16), paddingHorizontal: s(18) },
    sheetTitle: { color: '#fff', fontSize: s(16), fontWeight: '800', marginBottom: s(4) },
    reasons: { flexGrow: 0, flexShrink: 1 },
    reason: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: s(14), borderBottomWidth: 1, borderBottomColor: LINE },
    pressed: { opacity: 0.6 },
    reasonText: { color: '#fff', fontSize: s(14), fontWeight: '600', flexShrink: 1 },
    cancel: { paddingTop: s(16), paddingBottom: s(4) },
    cancelText: { color: GREEN, fontSize: s(14), fontWeight: '800', textAlign: 'center' },
  });
}