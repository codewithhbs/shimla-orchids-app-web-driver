// Request Refund: pick the items (and quantity) that had a problem; only their money comes back.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSWRConfig } from 'swr';
import { Screen, Header, Footer } from '../../../components/Screen';
import { Button, Card, Row, Skeleton, EmptyState } from '../../../components/ui';
import { DestinationPicker } from '../../../components/DestinationPicker';
import { useApi } from '../../../hooks/useApi';
import { post, errMsg } from '../../../api/client';
import { rupees } from '../../../lib/format';
import { haptic } from '../../../lib/haptics';
import { toast } from '../../../components/Toast';
import { colors, font, radius } from '../../../theme';

export default function RefundRequest() {
  const { id } = useLocalSearchParams();
  const { data, isLoading } = useApi(`/orders/${id}/refund-options`);
  const { mutate } = useSWRConfig();
  const [qty, setQty] = useState({});
  const [reason, setReason] = useState('');
  const [refundTo, setRefundTo] = useState('wallet');
  const [busy, setBusy] = useState(false);

  const items = data?.items || [];
  const picked = items.filter((i) => qty[i.variant] > 0);
  const total = Math.min(picked.reduce((s, i) => s + i.amounts[qty[i.variant] - 1], 0), data?.maxAmount || 0);
  const to = data?.destinations?.includes(refundTo) ? refundTo : 'wallet';
  const change = (i, n) => { haptic.tap(); setQty((q) => ({ ...q, [i.variant]: Math.min(Math.max(n, 0), i.remaining) })); };

  const submit = async () => {
    setBusy(true);
    try {
      await post(`/orders/${id}/refunds`, {
        items: picked.map((i) => ({ variant: i.variant, quantity: qty[i.variant] })),
        reason: reason.trim(), refundTo: to,
      });
      haptic.success();
      mutate((k) => String(Array.isArray(k) ? k[0] : k).includes('/orders'));
      toast('Refund request sent', 'success');
      router.back();
    } catch (e) { haptic.error(); toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Header title="Request Refund" />
      {isLoading ? <View style={{ padding: 16 }}><Skeleton height={220} radius={18} /></View> : !data?.eligible ? (
        <EmptyState icon="return-down-back" title="Refund not available" text="The refund time is over or these items are already refunded." />
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
            <Text style={[font.small, { marginBottom: 10 }]}>Only the items you pick are refunded. Delivery fee is not included.</Text>
            <Card>
              {items.map((i) => (
                <Row key={i.variant} style={{ paddingVertical: 8 }} gap={10}>
                  <Image source={i.image} style={styles.img} contentFit="contain" />
                  <View style={{ flex: 1 }}>
                    <Text style={font.label} numberOfLines={1}>{i.name}</Text>
                    <Text style={font.small}>{i.label} × {i.quantity}{i.remaining < i.quantity ? ` · ${i.quantity - i.remaining} already requested` : ''}</Text>
                  </View>
                  {i.remaining > 0 && (
                    <Row gap={10}>
                      <Pressable hitSlop={8} onPress={() => change(i, (qty[i.variant] || 0) - 1)} accessibilityLabel={`Less ${i.name}`}><Ionicons name="remove-circle-outline" size={26} color={colors.muted} /></Pressable>
                      <Text style={font.label}>{qty[i.variant] || 0}</Text>
                      <Pressable hitSlop={8} onPress={() => change(i, (qty[i.variant] || 0) + 1)} accessibilityLabel={`More ${i.name}`}><Ionicons name="add-circle" size={26} color={colors.primary} /></Pressable>
                    </Row>
                  )}
                </Row>
              ))}
            </Card>
            <TextInput value={reason} onChangeText={setReason} placeholder="What was wrong?" placeholderTextColor={colors.faint} multiline maxLength={300} style={styles.input} />
            <DestinationPicker options={data.destinations} value={to} onChange={setRefundTo} />
          </ScrollView>
          <Footer><Button title={picked.length ? `Request refund ${rupees(total)}` : 'Select items'} disabled={!picked.length || reason.trim().length < 3} loading={busy} onPress={submit} /></Footer>
        </>
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  img: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: '#F4F6F3' },
  input: { backgroundColor: colors.card, borderRadius: radius.md, padding: 12, minHeight: 80, textAlignVertical: 'top', color: colors.text, marginTop: 12 },
});
