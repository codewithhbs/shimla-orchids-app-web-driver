// Cancel Order: reason radio list + refund note.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSWRConfig } from 'swr';
import { Screen, Header, Footer } from '../../../components/Screen';
import { Button, Radio, Card } from '../../../components/ui';
import { DestinationPicker } from '../../../components/DestinationPicker';
import { useApi } from '../../../hooks/useApi';
import { post, errMsg } from '../../../api/client';
import { haptic } from '../../../lib/haptics';
import { toast } from '../../../components/Toast';
import { colors, font, radius } from '../../../theme';

const REASONS = ['Ordered by mistake', 'Delivery time is too long', 'Want to change items', 'Found a better price', 'Want to change address', 'Other'];

export default function Cancel() {
  const { id } = useLocalSearchParams();
  const { data } = useApi(`/orders/${id}`);
  const { mutate } = useSWRConfig();
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  const [refundTo, setRefundTo] = useState('wallet');
  const o = data?.order;
  const note = !o ? '' : o.paymentStatus !== 'paid' ? 'No payment was taken for this order.'
    : o.paymentMethod === 'wallet' ? 'The amount will be refunded to your Shimla Wallet instantly.'
      : '';
  const chooseRefund = o?.paymentStatus === 'paid' && o?.paymentMethod === 'online';

  const submit = async () => {
    setBusy(true);
    try {
      await post(`/orders/${id}/cancel`, { reason: reason === 'Other' ? other.trim() || 'Other' : reason, refundTo });
      haptic.success();
      mutate((k) => String(Array.isArray(k) ? k[0] : k).includes('/orders'));
      toast('Order cancelled', 'success');
      router.back();
    } catch (e) { haptic.error(); toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Header title="Cancel Order" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <Text style={[font.h3, { marginBottom: 12 }]}>Why are you cancelling?</Text>
        {REASONS.map((r) => (
          <Pressable key={r} onPress={() => { haptic.tap(); setReason(r); }} style={[styles.opt, reason === r && styles.on]}>
            <Radio on={reason === r} /><Text style={font.body}>{r}</Text>
          </Pressable>
        ))}
        {reason === 'Other' && <TextInput value={other} onChangeText={setOther} placeholder="Tell us more" placeholderTextColor={colors.faint} multiline maxLength={300} style={styles.input} />}
        {chooseRefund && <DestinationPicker options={['wallet', 'original']} value={refundTo} onChange={setRefundTo} />}
        {note ? <Card style={styles.note}><Ionicons name="information-circle" size={20} color={colors.blue} /><Text style={[font.small, { flex: 1, color: colors.text }]}>{note}</Text></Card> : null}
      </ScrollView>
      <Footer><Button title="Cancel Order" variant="danger" disabled={!reason} loading={busy} onPress={submit} /></Footer>
    </Screen>
  );
}
const styles = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, padding: 14, borderRadius: radius.md, marginBottom: 8, borderWidth: 1.5, borderColor: 'transparent' },
  on: { borderColor: colors.primary },
  input: { backgroundColor: colors.card, borderRadius: radius.md, padding: 12, minHeight: 80, textAlignVertical: 'top', color: colors.text, marginBottom: 8 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#EAF2FD', marginTop: 12 },
});
