// Order Details: status, items, bill, address, payment; actions: track, pay now, cancel, invoice,
// rate order, need help, refund status.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable, RefreshControl } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useSWRConfig } from 'swr';
import { Screen, Header, Footer } from '../../components/Screen';
import { Button, Card, Row, BillRow, Divider, Skeleton, ErrorState } from '../../components/ui';
import { statusColor } from '../../components/OrderCard';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../store/auth';
import { get, post, errMsg } from '../../api/client';
import { payOnline } from '../../lib/payments';
import { reorder } from '../../lib/reorder';
import { rupees, dateTime, STATUS_LABEL } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font, radius } from '../../theme';

const PAY = { cod: 'Cash on Delivery', online: 'Paid online', wallet: 'Shimla Wallet', credit: 'Vendor credit' };

function RateOrder({ order, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await post(`/orders/${order._id}/review`, { rating, ...(comment.trim() && { comment: comment.trim() }) }); haptic.success(); toast('Thanks for your feedback!', 'success'); onDone(); } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };
  return (
    <Card>
      <Text style={font.h3}>Rate Your Order</Text>
      <Row style={{ marginVertical: 12, justifyContent: 'center' }} gap={10}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable key={i} hitSlop={6} onPress={() => { haptic.tap(); setRating(i); }}>
            <Ionicons name={i <= rating ? 'star' : 'star-outline'} size={34} color={colors.accent} />
          </Pressable>
        ))}
      </Row>
      {rating > 0 && (
        <>
          <TextInput value={comment} onChangeText={setComment} placeholder="Tell us about the freshness & delivery (optional)" placeholderTextColor={colors.faint} multiline style={styles.comment} />
          <Button title="Submit" small onPress={submit} loading={busy} style={{ marginTop: 10 }} />
        </>
      )}
    </Card>
  );
}

export default function OrderDetail() {
  const { id } = useLocalSearchParams();
  const { data, error, isLoading, refresh, refreshing, mutate } = useApi(`/orders/${id}`);
  const user = useAuth((s) => s.user);
  const { mutate: gm } = useSWRConfig();
  const [busy, setBusy] = useState('');
  const [rated, setRated] = useState(false);

  if (error && !data) return <Screen><Header title="Order Details" /><ErrorState message={errMsg(error)} onRetry={refresh} /></Screen>;
  if (isLoading || !data) return <Screen><Header title="Order Details" /><View style={{ padding: 16, gap: 12 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={120} radius={18} />)}</View></Screen>;

  const o = data.order;
  const active = !['delivered', 'completed', 'cancelled', 'payment_failed'].includes(o.status);
  const canCancel = ['pending_payment', 'placed', 'accepted'].includes(o.status);
  const needsPay = o.paymentMethod === 'online' && o.status === 'pending_payment' && o.paymentStatus !== 'paid';
  const delivered = ['delivered', 'completed'].includes(o.status);
  const color = statusColor(o);

  const pay = async () => {
    setBusy('pay');
    try {
      const r = await post(`/orders/${o._id}/pay`);
      await payOnline(r.order, r.payment, undefined, user, gm);
      haptic.success(); toast('Payment successful', 'success'); mutate();
    } catch (e) { haptic.error(); toast(e.cancelled ? 'Payment cancelled' : errMsg(e), 'error'); } finally { setBusy(''); }
  };
  const invoice = async () => {
    setBusy('inv');
    try { const { data: d } = await get(`/orders/${o._id}/invoice`); await WebBrowser.openBrowserAsync(d.url, { toolbarColor: colors.primary }); } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(''); }
  };

  return (
    <Screen>
      <Header title="Order Details" subtitle={`#${o.number}`} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View><Text style={font.small}>Placed on {dateTime(o.createdAt)}</Text><Text style={[font.h3, { color, marginTop: 4 }]}>{STATUS_LABEL[o.status] || o.status}</Text></View>
            <Ionicons name={delivered ? 'checkmark-circle' : o.status === 'cancelled' ? 'close-circle' : 'time'} size={32} color={color} />
          </Row>
          {active && o.status !== 'pending_payment' && <Button small title="Track Order" icon="navigate" onPress={() => router.push(`/order/track/${o._id}`)} style={{ marginTop: 12 }} />}
          {needsPay && <Button small title={`Pay ${rupees(o.total)} now`} loading={busy === 'pay'} onPress={pay} style={{ marginTop: 12 }} />}
        </Card>

        {data.refunds?.map((r) => (
          <Card key={r._id} onPress={() => router.push(`/order/refund/${o._id}`)}>
            <Row>
              <Ionicons name="return-down-back" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={font.label}>Refund {r.status} · {rupees(r.amount)}</Text>
                {r.items?.length ? <Text style={font.small}>{r.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Row>
          </Card>
        ))}

        <Card>
          <Text style={[font.h3, { marginBottom: 6 }]}>Items</Text>
          {o.items.map((i, k) => (
            <Row key={k} style={{ paddingVertical: 6 }} gap={10}>
              <Image source={i.image} style={styles.img} contentFit="contain" />
              <View style={{ flex: 1 }}><Text style={font.label} numberOfLines={1}>{i.name}</Text><Text style={font.small}>{i.label} × {i.quantity}</Text></View>
              <Text style={font.label}>{rupees(i.total)}</Text>
            </Row>
          ))}
        </Card>

        <Card>
          <Text style={[font.h3, { marginBottom: 4 }]}>Bill Details</Text>
          <BillRow label="Item Total" value={rupees(o.subtotal)} />
          {o.discount ? <BillRow label="Discount" value={`− ${rupees(o.discount)}`} color={colors.primary} /> : null}
          <BillRow label="Delivery Fee" value={o.deliveryCharge ? rupees(o.deliveryCharge) : 'FREE'} />
          {o.tax ? <BillRow label="Taxes" value={rupees(o.tax)} /> : null}
          <Divider />
          <BillRow label="Total" value={rupees(o.total)} bold />
          <Text style={[font.small, { marginTop: 6 }]}>{PAY[o.paymentMethod]} · {o.paymentStatus.replace(/_/g, ' ')}</Text>
        </Card>

        <Card>
          <Text style={[font.h3, { marginBottom: 6 }]}>Delivery Address</Text>
          <Text style={font.label}>{o.addressSnapshot?.name} · {o.addressSnapshot?.mobile}</Text>
          <Text style={[font.small, { lineHeight: 18 }]}>{[o.addressSnapshot?.line1, o.addressSnapshot?.landmark, o.addressSnapshot?.state, o.addressSnapshot?.pincode].filter(Boolean).join(', ')}</Text>
        </Card>

        {delivered && <Button small variant="soft" title="Request refund for an item" icon="return-down-back-outline" onPress={() => router.push(`/order/refund-request/${o._id}`)} />}

        {delivered && !rated && <RateOrder order={o} onDone={() => setRated(true)} />}

        <Row gap={10}>
          {delivered && <Button small variant="soft" title="Invoice" icon="document-text-outline" loading={busy === 'inv'} onPress={invoice} style={{ flex: 1 }} />}
          <Button small variant="soft" title="Need Help?" icon="help-buoy-outline" onPress={() => router.push({ pathname: '/support/new', params: { order: o._id, number: o.number } })} style={{ flex: 1 }} />
        </Row>
      </ScrollView>
      {(canCancel || delivered || o.status === 'cancelled') && (
        <Footer style={{ flexDirection: 'row', gap: 10 }}>
          {canCancel && <Button title="Cancel Order" variant="outline" textStyle={{ color: colors.red }} style={{ flex: 1, borderColor: colors.red }} onPress={() => router.push(`/order/cancel/${o._id}`)} />}
          {(delivered || o.status === 'cancelled') && <Button title="Reorder" icon="refresh" onPress={() => reorder(o)} style={{ flex: 1 }} />}
        </Footer>
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  img: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: '#F4F6F3' },
  comment: { backgroundColor: colors.soft, borderRadius: radius.md, padding: 12, minHeight: 70, textAlignVertical: 'top', color: colors.text, fontSize: 14 },
});
