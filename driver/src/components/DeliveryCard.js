// Delivery list card (Home + History): order id (last 4 digits), stage pill, store → customer route, time and amount.
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Touch } from './ui';
import { rupees, dateTime, shortId } from '../lib/format';
import { colors, font, radius, shadow } from '../theme';

export const STAGE = {
  assigned: ['New – respond', colors.warn, colors.warnSoft],
  accepted: ['Go to store', colors.blue, colors.blueSoft],
  picked_up: ['On the way', colors.primary, colors.primarySoft],
  arrived: ['At customer', colors.purple, colors.purpleSoft],
  delivered: ['Delivered', colors.primary, colors.primarySoft],
  failed: ['Failed', colors.red, colors.redSoft],
  rejected: ['Declined', colors.muted, colors.line],
};

export const StagePill = ({ status }) => {
  const [label, fg, bg] = STAGE[status] || [status, colors.muted, colors.line];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <View style={[styles.pillDot, { backgroundColor: fg }]} />
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
};

export const DeliveryCard = memo(({ d, onPress }) => {
  const o = d.order || {};
  const a = o.addressSnapshot;
  const cod = o.paymentMethod === 'cod';
  const accent = (STAGE[d.status] || [])[1] || colors.border;

  return (
    <Touch onPress={onPress} style={styles.card}>
      <View style={[styles.accent, { backgroundColor: accent }]} />
      <View style={styles.body}>
        <View style={styles.top}>
          <View style={styles.idWrap}>
            <Ionicons name="receipt-outline" size={15} color={colors.muted} />
            <Text style={styles.id}>{shortId(o.number)}</Text>
          </View>
          <StagePill status={d.status} />
        </View>

        <View style={styles.route}>
          <View style={styles.rail}>
            <View style={[styles.dot, { backgroundColor: colors.ink }]} />
            <View style={styles.railLine} />
            <View style={[styles.dot, { backgroundColor: colors.red }]} />
          </View>
          <View style={{ flex: 1, gap: 10 }}>
            <Text style={styles.stop} numberOfLines={1}>{d.store?.name || 'Store'}</Text>
            <Text style={[styles.stop, !a?.line1 && { color: colors.faint }]} numberOfLines={1}>{a?.line1 || 'Address not available'}</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <View style={styles.time}>
            <Ionicons name="time-outline" size={13} color={colors.muted} />
            <Text style={styles.date}>{dateTime(d.deliveredAt || d.assignedAt)}</Text>
          </View>
          <View style={[styles.amountPill, { backgroundColor: cod ? colors.redSoft : colors.primarySoft }]}>
            <Text style={[styles.amount, { color: cod ? colors.red : colors.primary }]}>{cod ? `Collect ${rupees(o.total)}` : `Paid ${rupees(o.total)}`}</Text>
          </View>
        </View>
      </View>
    </Touch>
  );
});

const styles = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.lg, marginBottom: 10, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', ...shadow(1) },
  accent: { width: 4 },
  body: { flex: 1, paddingHorizontal: 14, paddingVertical: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  idWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  id: { fontSize: 17, fontWeight: '900', color: colors.text, letterSpacing: -0.2 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 11, fontWeight: '800' },
  route: { flexDirection: 'row', gap: 10, marginTop: 12 },
  rail: { alignItems: 'center', paddingVertical: 4 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  railLine: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 3, borderRadius: 1 },
  stop: { ...font.body, fontSize: 13.5, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  time: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  date: { ...font.small, fontSize: 11.5 },
  amountPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  amount: { fontSize: 12, fontWeight: '800' },
});