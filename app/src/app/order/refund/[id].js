// Refund Status: refund id (copy), amount, timeline.
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Screen, Header, Footer } from '../../../components/Screen';
import { Button, Card, Row, Skeleton, EmptyState } from '../../../components/ui';
import { Timeline } from '../../../components/Timeline';
import { useApi } from '../../../hooks/useApi';
import { rupees, dateTime } from '../../../lib/format';
import { toast } from '../../../components/Toast';
import { colors, font } from '../../../theme';

const ORDER = ['requested', 'approved', 'initiated', 'refunded'];

export default function Refund() {
  const { id } = useLocalSearchParams();
  const { data, isLoading } = useApi(`/orders/${id}`);
  const [sel, setSel] = useState(0);
  const refunds = data?.refunds || [];
  const r = refunds[sel] || refunds[0];
  const o = data?.order;
  const coupon = r?.destination === 'coupon';
  const toWallet = !coupon && (r?.destination === 'wallet' || o?.paymentMethod === 'wallet');
  const rank = r ? (r.status === 'rejected' ? -1 : ORDER.indexOf(r.status)) : -1;
  const steps = r?.status === 'rejected'
    ? [{ key: 'a', title: 'Refund requested', done: true }, { key: 'b', title: 'Refund rejected', sub: 'Contact support for details', done: true }]
    : [
      { key: 'requested', title: 'Refund requested', sub: dateTime(r?.createdAt), done: rank >= 0 },
      { key: 'approved', title: 'Approved', done: rank >= 1 },
      { key: 'initiated', title: 'Refund initiated', sub: coupon ? 'Coupon created on approval' : toWallet ? 'Added to wallet on approval' : 'Sent to your bank / payment app', done: rank >= 2 },
      { key: 'refunded', title: 'Refund completed', sub: coupon ? 'Use your coupon at checkout' : toWallet ? 'Credited to Shimla Wallet' : 'Usually 5–7 working days', done: rank >= 3 },
    ];
  return (
    <Screen>
      <Header title="Refund Status" />
      {isLoading ? <View style={{ padding: 16 }}><Skeleton height={200} radius={18} /></View> : !r ? <EmptyState icon="return-down-back" title="No refund for this order" /> : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
          {refunds.length > 1 && (
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {refunds.map((x, k) => <Button key={x._id} small variant={x._id === r._id ? 'primary' : 'soft'} title={`Refund ${refunds.length - k} · ${rupees(x.amount)}`} onPress={() => setSel(k)} />)}
            </Row>
          )}
          <Card style={{ alignItems: 'center' }}>
            <Ionicons name={r.status === 'refunded' ? 'checkmark-circle' : 'time'} size={48} color={r.status === 'rejected' ? colors.red : colors.primary} />
            <Text style={[font.h1, { marginTop: 8 }]}>{rupees(r.amount)}</Text>
            <Text style={font.small}>for order #{o?.number}</Text>
            {r.items?.length ? <Text style={[font.small, { textAlign: 'center', marginTop: 4 }]}>{r.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</Text> : null}
          </Card>
          {r.couponCode ? (
            <Card onPress={async () => { await Clipboard.setStringAsync(r.couponCode); toast('Coupon code copied', 'success'); }}>
              <Text style={font.small}>Your coupon (orders above {rupees(r.amount)})</Text>
              <Text style={font.h1}>{r.couponCode}</Text>
            </Card>
          ) : null}
          <Card onPress={async () => { await Clipboard.setStringAsync(String(r._id)); toast('Refund ID copied', 'success'); }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View><Text style={font.small}>Refund ID</Text><Text style={font.label}>{String(r._id).toUpperCase()}</Text></View>
              <Ionicons name="copy-outline" size={20} color={colors.primary} />
            </Row>
          </Card>
          <Card><Timeline steps={steps} /></Card>
        </ScrollView>
      )}
      <Footer><Button title="Back to Orders" onPress={() => router.navigate('/(tabs)/orders')} /></Footer>
    </Screen>
  );
}
