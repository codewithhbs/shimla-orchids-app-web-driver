// Home: green hero with greeting + duty switch, today's numbers, live map card, setup warning and active orders.
import { useEffect, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../store/auth';
import { useDuty, missingPermissions } from '../../store/duty';
import { useIncoming } from '../../store/incoming';
import { usePosition } from '../../lib/tracking';
import { useApi } from '../../hooks/useApi';
import { useInsets } from '../../hooks/useInsets';
import { EmptyState, Skeleton } from '../../components/ui';
import { DeliveryCard } from '../../components/DeliveryCard';
import { rupees } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { colors, font, radius, shadow } from '../../theme';

function DutySwitch({ on, busy, disabled, onPress }) {
  const x = useSharedValue(on ? 1 : 0);
  useEffect(() => { x.value = withTiming(on ? 1 : 0, { duration: 180 }); }, [on, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 26 }] }));
  return (
    <Pressable onPress={onPress} disabled={busy || disabled} hitSlop={8} accessibilityRole="switch" accessibilityState={{ checked: on, busy }}
      style={[styles.track, on && styles.trackOn, (busy || disabled) && { opacity: 0.6 }]}>
      <Animated.View style={[styles.knob, knob]}>
        <Ionicons name={on ? 'flash' : 'power'} size={14} color={on ? colors.primary : colors.muted} />
      </Animated.View>
    </Pressable>
  );
}

function Stat({ icon, tint, bg, label, value }) {
  return (
    <View style={styles.stat}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}><Ionicons name={icon} size={16} color={tint} /></View>
      <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export default function Home() {
  const insets = useInsets();
  const { user, profile } = useAuth();
  const online = Boolean(profile?.isOnline);
  const busy = useDuty((s) => s.busy);
  const me = usePosition((s) => s.pos);
  const waiting = useIncoming((s) => s.queue.length);
  const summary = useApi('/summary', undefined, { refreshInterval: 60000 });
  const active = useApi('/deliveries', { limit: 20 });
  const [missing, setMissing] = useState([]);
  useEffect(() => { missingPermissions().then(setMissing).catch(() => {}); }, [online]);

  const s = summary.data || {};
  const list = (active.data || []).filter((d) => d.status !== 'assigned');
  const locked = Boolean(profile && !profile.isVerified && !online);
  const toggle = () => { haptic.medium(); (online ? useDuty.getState().goOffline : useDuty.getState().goOnline)(); };
  const refresh = () => { summary.refresh(); active.refresh(); useIncoming.getState().refresh(); };
  const initials = (user?.name || 'R').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const dutyText = profile && !profile.isVerified ? 'Verification pending with admin'
    : online ? (waiting ? `${waiting} order waiting for you` : 'Waiting for new orders…') : 'Go online to start receiving orders';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={active.refreshing} onRefresh={refresh} tintColor="#fff" colors={[colors.primary]} progressBackgroundColor="#fff" progressViewOffset={insets.top} />}>

        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <View style={styles.heroRow}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.hi}>Hello,</Text>
              <Text style={styles.name} numberOfLines={1}>{user?.name || 'Rider'}</Text>
              {profile?.store?.name ? <Text style={styles.storeName} numberOfLines={1}>{profile.store.name}</Text> : null}
            </View>
            <Pressable onPress={() => router.push('/notifications')} style={styles.bell} accessibilityLabel="Notifications" hitSlop={8}>
              <Ionicons name="notifications-outline" size={22} color="#fff" />
              {s.unread ? <View style={styles.badge}><Text style={styles.badgeText}>{s.unread > 99 ? '99+' : s.unread}</Text></View> : null}
            </Pressable>
          </View>
        </View>

        <Animated.View entering={FadeInDown.duration(280)} style={styles.duty}>
          <View style={[styles.dutyDot, { backgroundColor: online ? colors.primary : colors.faint }]} />
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>{online ? 'You’re online' : 'You’re offline'}</Text>
            <Text style={[font.small, { marginTop: 2 }]} numberOfLines={2}>{dutyText}</Text>
          </View>
          <DutySwitch on={online} busy={busy} disabled={locked} onPress={toggle} />
        </Animated.View>

        {missing.length > 0 && (
          <Pressable onPress={() => router.push('/setup')} style={styles.warn}>
            <Ionicons name="warning" size={18} color={colors.warn} />
            <Text style={[font.small, { flex: 1, color: colors.warn }]}>Some permissions are off. You may miss order alerts. Tap to fix.</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.warn} />
          </Pressable>
        )}

        <View style={styles.stats}>
          {summary.isLoading ? <Skeleton height={96} radius={16} /> : (
            <>
              <Stat icon="checkmark-done" tint={colors.primary} bg={colors.primarySoft} label="Delivered" value={s.delivered ?? 0} />
              <Stat icon="wallet" tint={colors.blue} bg={colors.blueSoft} label="Earned today" value={rupees(s.earned)} />
              <Stat icon="cash" tint={colors.red} bg={colors.redSoft} label="Cash in hand" value={rupees(s.cash)} />
            </>
          )}
        </View>

        <View style={styles.mapCard}>
          {me ? (
            <MapView style={StyleSheet.absoluteFill} provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
              region={{ latitude: me.lat, longitude: me.lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
              scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false} showsPointsOfInterest={false}>
              <Marker coordinate={{ latitude: me.lat, longitude: me.lng }} anchor={{ x: 0.5, y: 0.5 }} flat rotation={me.heading || 0}>
                <View style={styles.me}><MaterialCommunityIcons name="navigation" size={16} color="#fff" /></View>
              </Marker>
            </MapView>
          ) : <View style={[StyleSheet.absoluteFill, styles.mapEmpty]}><Ionicons name="map-outline" size={34} color={colors.faint} /><Text style={font.small}>Waiting for your location…</Text></View>}
          <View style={styles.mapChip}><Ionicons name="locate" size={12} color={colors.primary} /><Text style={styles.mapChipText}>Live location</Text></View>
        </View>

        <View style={styles.sectionRow}>
          <Text style={font.h3}>Active orders</Text>
          {list.length ? <View style={styles.count}><Text style={styles.countText}>{list.length}</Text></View> : null}
        </View>
        <View style={{ paddingHorizontal: 16 }}>
          {active.isLoading ? [0, 1].map((i) => <Skeleton key={i} height={140} radius={16} style={{ marginBottom: 10 }} />)
            : list.length ? list.map((d) => <DeliveryCard key={d._id} d={d} onPress={() => router.push(`/delivery/${d._id}`)} />)
              : <EmptyState icon="bicycle-outline" title={online ? 'No active orders' : 'You are offline'} text={online ? 'New orders will ring and open automatically.' : 'Go online to receive orders.'} />}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.heroB, paddingHorizontal: 16, paddingBottom: 64, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.glass, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)' },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '900' },
  hi: { color: '#CFE5D3', fontSize: 12.5 },
  name: { color: '#fff', fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  storeName: { color: '#CFE5D3', fontSize: 12, marginTop: 1 },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.glass, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: colors.heroB },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },

  duty: { marginHorizontal: 16, marginTop: -40, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, ...shadow(3) },
  dutyDot: { width: 10, height: 10, borderRadius: 5 },
  track: { width: 62, height: 36, borderRadius: 18, backgroundColor: colors.line, padding: 3, justifyContent: 'center' },
  trackOn: { backgroundColor: colors.primary },
  knob: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow(2) },

  warn: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.warnSoft },

  stats: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 14 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.border, gap: 6 },
  statIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  statVal: { fontSize: 18, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  statLabel: { fontSize: 11.5, color: colors.muted },

  mapCard: { height: 150, marginHorizontal: 16, marginTop: 14, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.border },
  mapEmpty: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  me: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  mapChip: { position: 'absolute', left: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill },
  mapChipText: { fontSize: 11, fontWeight: '800', color: colors.primary },

  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 20, marginBottom: 10 },
  count: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  countText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});