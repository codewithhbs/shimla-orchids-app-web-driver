// Earnings (per delivery payouts: pending / paid) and COD cash collected, for today / 7 days / 30 days.
import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header } from '../../components/Screen';
import { Chip, EmptyState, ErrorState, Skeleton } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { rupees, dateTime } from '../../lib/format';
import { colors, font, radius, shadow } from '../../theme';

const ist = (offsetDays = 0) => new Date(Date.now() + 19800000 - offsetDays * 86400000).toISOString().slice(0, 10);
const RANGES = [['today', 'Today', 0], ['week', '7 days', 6], ['month', '30 days', 29]];

export default function Earnings() {
  const [range, setRange] = useState('today');
  const [tab, setTab] = useState('earnings');
  const params = useMemo(() => { const r = RANGES.find((x) => x[0] === range); return { from: ist(r[2]), to: ist(0) }; }, [range]);
  const earn = useApi('/earnings', params);
  const cash = useApi('/cash', params);
  const e = earn.data || {};
  const c = cash.data || {};
  const rows = tab === 'earnings' ? e.items || [] : c.items || [];
  const loading = tab === 'earnings' ? earn.isLoading : cash.isLoading;
  const error = tab === 'earnings' ? earn.error : cash.error;

  return (
    <Screen>
      <Header title="Earnings" back={false} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={earn.refreshing || cash.refreshing} onRefresh={() => { earn.refresh(); cash.refresh(); }} tintColor={colors.primary} colors={[colors.primary]} />}>
        <View style={styles.chips}>{RANGES.map(([k, l]) => <Chip key={k} label={l} active={range === k} onPress={() => setRange(k)} />)}</View>

        <View style={styles.hero}>
          <Text style={styles.heroLabel}>Total earned</Text>
          {earn.isLoading ? <Skeleton width={120} height={34} style={{ marginTop: 6, opacity: 0.4 }} /> : <Text style={styles.heroVal}>{rupees(e.total)}</Text>}
          <View style={styles.heroRow}>
            <View><Text style={styles.heroSmall}>Pending payout</Text><Text style={styles.heroSub}>{rupees(e.pending)}</Text></View>
            <View><Text style={styles.heroSmall}>Paid</Text><Text style={styles.heroSub}>{rupees(e.paid)}</Text></View>
            <View><Text style={styles.heroSmall}>Cash in hand</Text><Text style={styles.heroSub}>{rupees(c.total)}</Text></View>
          </View>
        </View>

        <View style={[styles.chips, { marginTop: 18 }]}>
          <Chip label="Payouts" icon="wallet-outline" active={tab === 'earnings'} onPress={() => setTab('earnings')} />
          <Chip label="Cash collected" icon="cash-outline" active={tab === 'cash'} onPress={() => setTab('cash')} />
        </View>

        {loading ? [0, 1, 2].map((i) => <Skeleton key={i} height={60} radius={12} style={{ marginTop: 10 }} />)
          : error ? <ErrorState message="Couldn't load" onRetry={() => { earn.refresh(); cash.refresh(); }} />
            : rows.length ? rows.map((r) => (
              <View key={r._id} style={styles.row}>
                <View style={[styles.icon, { backgroundColor: tab === 'cash' ? colors.redSoft : colors.primarySoft }]}>
                  <Ionicons name={tab === 'cash' ? 'cash' : 'bicycle'} size={18} color={tab === 'cash' ? colors.red : colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={font.label}>{tab === 'cash' ? 'COD collected' : 'Delivery payout'}</Text>
                  <Text style={font.small}>{dateTime(r.createdAt)}{tab === 'earnings' ? ` · ${r.status === 'paid' ? 'Paid' : 'Pending'}` : ''}</Text>
                </View>
                <Text style={[font.label, { fontSize: 15 }]}>{rupees(r.amount)}</Text>
              </View>
            )) : <EmptyState icon="wallet-outline" title="Nothing here yet" text="Complete deliveries to see them here." />}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: 8 },
  hero: { marginTop: 14, backgroundColor: colors.primary, borderRadius: radius.lg, padding: 18, ...shadow(2) },
  heroLabel: { color: '#DDEBD9', fontWeight: '600' },
  heroVal: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 2 },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  heroSmall: { color: '#BFD6BA', fontSize: 11 },
  heroSub: { color: '#fff', fontWeight: '800', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, marginTop: 10, borderWidth: 1, borderColor: colors.border },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
