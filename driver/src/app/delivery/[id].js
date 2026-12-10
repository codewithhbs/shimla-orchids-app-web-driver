// Active delivery: full-screen navigation map + stage panel.
// accepted → ride to store → swipe "Picked up" → ride to customer → swipe "Arrived" → complete (OTP/cash/proof).
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSWRConfig } from 'swr';
import { useApi } from '../../hooks/useApi';
import { useRoute } from '../../hooks/useRoute';
import { useInsets } from '../../hooks/useInsets';
import { usePosition, setActiveOrder } from '../../lib/tracking';
import { post, errMsg } from '../../api/client';
import { pt } from '../../lib/links';
import { navigateTo, call } from '../../lib/nav';
import { rupees, timeOnly, shortId } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { NavMap } from '../../components/NavMap';
import { SwipeButton } from '../../components/SwipeButton';
import { StagePill } from '../../components/DeliveryCard';
import { IconButton, Loader, ErrorState, Button } from '../../components/ui';
import { toast } from '../../components/Toast';
import { colors, font, radius, shadow } from '../../theme';

const FAIL = ['Customer not reachable', 'Customer not at address', 'Wrong / incomplete address', 'Customer refused order', 'Vehicle breakdown', 'Other'];
const PANEL = 340; // visible panel height above the nav bar; the map keeps its markers clear of it

function KeepAwake() { useKeepAwake('delivery'); return null; }

export default function Delivery() {
  const { id } = useLocalSearchParams();
  const insets = useInsets();
  const { mutate } = useSWRConfig();
  const q = useApi(id ? `/deliveries/${id}` : null);
  const me = usePosition((s) => s.pos);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState(false);
  const [items, setItems] = useState(false);

  const d = q.data;
  const o = d?.order || {};
  const a = o.addressSnapshot || {};
  const store = pt(d?.store?.location);
  const drop = pt(a.location);
  const toStore = d?.status === 'accepted';
  const target = toStore ? store : drop;
  const route = useRoute(me, ['accepted', 'picked_up', 'arrived'].includes(d?.status) ? target : null);
  const live = ['accepted', 'picked_up', 'arrived'].includes(d?.status);

  useEffect(() => { if (live && o._id) setActiveOrder(o._id); }, [live, o._id]);

  const refreshAll = () => { q.refresh(); mutate((k) => /^\/(deliveries|summary)/.test(Array.isArray(k) ? k[0] : String(k))); };

  const act = async (path, reset, done) => {
    setBusy(true);
    try { await post(`/deliveries/${id}/${path}`); haptic.success(); done?.(); refreshAll(); } catch (e) { toast(errMsg(e), 'error'); haptic.error(); reset?.(); } finally { setBusy(false); }
  };

  const doFail = async (reason) => {
    setBusy(true);
    try {
      await post(`/deliveries/${id}/fail`, { reason });
      setActiveOrder(null); setFail(false); toast('Marked as not delivered');
      refreshAll(); router.back();
    } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };

  const eta = route?.durationSeconds ? Math.max(1, Math.round(route.durationSeconds / 60)) : null;
  const kmLeft = route?.distanceMeters != null ? (route.distanceMeters / 1000).toFixed(1) : null;
  const count = useMemo(() => (o.items || []).reduce((n, i) => n + (i.quantity || 1), 0), [o.items]);

  if (q.isLoading) return <Loader style={{ flex: 1 }} />;
  if (q.error || !d) return <View style={{ flex: 1, paddingTop: insets.top }}><ErrorState message="Couldn't load this delivery" onRetry={q.refresh} /></View>;

  const cod = o.paymentMethod === 'cod';
  const who = toStore
    ? { title: d.store?.name, sub: d.store?.address, phone: d.store?.mobile, icon: 'storefront', caption: 'PICKUP FROM' }
    : { title: a.name, sub: [a.line1, a.landmark && `Near ${a.landmark}`, a.pincode].filter(Boolean).join(', '), phone: a.mobile, icon: 'person', caption: 'DELIVER TO' };
  const panelBottom = insets.bottom + 14;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="dark" />
      {live && <KeepAwake />}
      <NavMap me={me} store={store} drop={drop} target={live ? target : null} polyline={live ? route?.polyline : null} bottomInset={PANEL + insets.bottom} topInset={insets.top + 64} />

      <View style={[styles.top, { top: insets.top + 8 }]}>
        <IconButton name="arrow-back" onPress={() => router.back()} label="Back" />
        {live && eta ? (
          <View style={styles.eta}>
            <Text style={styles.etaMin}>{eta} min</Text>
            <Text style={font.small} numberOfLines={1}>{kmLeft} km · {toStore ? 'to store' : 'to customer'}</Text>
          </View>
        ) : <View style={{ flex: 1 }} />}
        {live && target ? (
          <Pressable onPress={() => { haptic.tap(); navigateTo(target, who.title); }} style={styles.navBtn} accessibilityLabel="Start navigation">
            <Ionicons name="navigate" size={18} color="#fff" /><Text style={styles.navText}>Navigate</Text>
          </Pressable>
        ) : null}
      </View>

      <Animated.View entering={FadeInUp.duration(250)} style={[styles.panel, { paddingBottom: panelBottom }]}>
        <View style={styles.handle} />
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.caps}>ORDER</Text>
            <Text style={styles.orderId}>{shortId(o.number)}</Text>
          </View>
          <StagePill status={d.status} />
        </View>

        {live || d.status === 'assigned' ? (
          <>
            <View style={styles.who}>
              <View style={styles.whoIcon}><Ionicons name={who.icon} size={20} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.caps}>{who.caption}</Text>
                <Text style={font.label} numberOfLines={1}>{who.title}</Text>
                <Text style={font.small} numberOfLines={2}>{who.sub}</Text>
              </View>
              <IconButton name="call" color="#fff" bg={colors.primary} onPress={() => call(who.phone)} label="Call" />
            </View>

            <View style={styles.meta}>
              <Pressable onPress={() => setItems(true)} style={styles.metaBox} accessibilityRole="button">
                <Ionicons name="basket-outline" size={18} color={colors.text} />
                <Text style={[font.label, { flex: 1 }]}>{count} item{count === 1 ? '' : 's'}</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.muted} />
              </Pressable>
              <View style={[styles.metaBox, { backgroundColor: cod ? colors.redSoft : colors.primarySoft }]}>
                <Ionicons name={cod ? 'cash-outline' : 'checkmark-circle-outline'} size={18} color={cod ? colors.red : colors.primary} />
                <Text style={[font.label, { color: cod ? colors.red : colors.primary }]} numberOfLines={1}>{cod ? `Collect ${rupees(o.total)}` : 'Prepaid'}</Text>
              </View>
            </View>
            {o.deliveryTime?.to ? <Text style={[font.small, { marginTop: 8 }]}>Deliver by {timeOnly(o.deliveryTime.to)}</Text> : null}

            <View style={{ marginTop: 14 }}>
              {d.status === 'assigned' && <Text style={[font.body, { textAlign: 'center' }]}>Respond to this order on the new-order screen.</Text>}
              {d.status === 'accepted' && <SwipeButton label="Picked up order" loading={busy} onComplete={(reset) => act('pickup', reset)} />}
              {d.status === 'picked_up' && <SwipeButton label="Arrived at customer" color={colors.blue} loading={busy} onComplete={(reset) => act('arrived', reset)} />}
              {d.status === 'arrived' && <SwipeButton label="Complete delivery" color={colors.purple} onComplete={(reset) => { reset(); router.push(`/deliver/${id}`); }} />}
            </View>
            {live && <Pressable onPress={() => setFail(true)} style={styles.failLink} hitSlop={8}><Text style={styles.failText}>Can’t deliver this order?</Text></Pressable>}
          </>
        ) : (
          <View style={{ alignItems: 'center', paddingVertical: 20, gap: 8 }}>
            <Ionicons name={d.status === 'delivered' ? 'checkmark-circle' : 'close-circle'} size={48} color={d.status === 'delivered' ? colors.primary : colors.red} />
            <Text style={font.h3}>{d.status === 'delivered' ? 'Delivered' : 'Closed'}</Text>
            <Text style={font.small}>{d.status === 'delivered' ? `at ${timeOnly(d.deliveredAt)}` : (d.history?.[d.history.length - 1]?.status || '')}</Text>
            <Button title="Back to home" variant="soft" onPress={() => router.replace('/(tabs)')} style={{ alignSelf: 'stretch', marginTop: 8 }} />
          </View>
        )}
      </Animated.View>

      <Modal visible={items} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setItems(false)}>
        <Pressable style={styles.backdrop} onPress={() => setItems(false)}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.handle} />
            <Text style={[font.h3, { marginBottom: 10 }]}>Items to pick up · {shortId(o.number)}</Text>
            <ScrollView style={{ maxHeight: 360 }}>
              {(o.items || []).map((i, n) => (
                <View key={n} style={styles.itemRow}>
                  <Text style={styles.qty}>{i.quantity}×</Text>
                  <Text style={[font.body, { flex: 1 }]}>{i.name}{i.label ? ` · ${i.label}` : ''}</Text>
                </View>
              ))}
            </ScrollView>
            <Button title="Done" onPress={() => setItems(false)} style={{ marginTop: 12 }} />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={fail} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setFail(false)}>
        <Pressable style={styles.backdrop} onPress={() => setFail(false)}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.handle} />
            <Text style={font.h3}>Why can’t you deliver?</Text>
            <Text style={[font.small, { marginBottom: 8 }]}>The store will be notified to reassign or call the customer.</Text>
            {FAIL.map((r) => (
              <Pressable key={r} disabled={busy} onPress={() => doFail(r)} style={styles.reason}>
                <Text style={font.body}>{r}</Text><Ionicons name="chevron-forward" size={16} color={colors.faint} />
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  eta: { flex: 1, backgroundColor: '#fff', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8, ...shadow(2) },
  etaMin: { fontSize: 18, fontWeight: '900', color: colors.primary },
  navBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.blue, paddingHorizontal: 14, height: 44, borderRadius: 22, ...shadow(2) },
  navText: { color: '#fff', fontWeight: '800' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 16, paddingTop: 8, ...shadow(8) },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  caps: { fontSize: 10.5, fontWeight: '800', color: colors.muted, letterSpacing: 0.6 },
  orderId: { fontSize: 24, fontWeight: '900', color: colors.text, letterSpacing: -0.5, marginTop: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, backgroundColor: colors.bgApp, borderRadius: radius.lg, padding: 12 },
  whoIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', gap: 10, marginTop: 10 },
  metaBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.bgApp, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 12 },
  failLink: { alignSelf: 'center', marginTop: 12 },
  failText: { color: colors.red, fontWeight: '700', fontSize: 13 },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, paddingTop: 10 },
  itemRow: { flexDirection: 'row', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  qty: { fontWeight: '900', color: colors.primary, minWidth: 28 },
  reason: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
});