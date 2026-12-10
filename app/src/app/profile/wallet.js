// My Wallet: balance, Add Money (Razorpay top-up), transactions with filters.
import { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, ActivityIndicator, Modal, Pressable } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Screen, Header } from '../../components/Screen';
import { Button, Chip, Input, Row, EmptyState, Skeleton } from '../../components/ui';
import { usePaged, useApi } from '../../hooks/useApi';
import { useAuth } from '../../store/auth';
import { post, errMsg } from '../../api/client';
import { openRazorpay } from '../../lib/razorpay';
import { rupees, dateTime } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font, radius, shadow } from '../../theme';

const FILTERS = [['', 'All'], ['order', 'Order'], ['refund', 'Refund'], ['topup', 'Add Money']];
const QUICK = [200, 500, 1000, 2000];
const LABEL = { topup: 'Money added', order: 'Order payment', refund: 'Refund', admin: 'Adjustment' };

export default function Wallet() {
  const params = useLocalSearchParams();
  const user = useAuth((s) => s.user);
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(params.add === '1');
  const [amount, setAmount] = useState('500');
  const [busy, setBusy] = useState(false);
  const head = useApi('/wallet', { limit: 1 });
  const list = usePaged('/wallet', reason ? { reason } : {}, 20, (d) => d?.transactions);
  const txns = list.items;

  const add = async () => {
    const rs = Number(amount);
    if (!(rs >= 10 && rs <= 50000)) return toast('Enter an amount between ₹10 and ₹50,000', 'error');
    setBusy(true);
    try {
      const p = await post('/wallet/topup', { amount: Math.round(rs * 100) });
      const res = await openRazorpay(p, { user });
      await post('/wallet/verify', res);
      haptic.success(); toast(`${rupees(rs * 100)} added to wallet`, 'success');
      setOpen(false); head.refresh(); list.refresh();
    } catch (e) { haptic.error(); toast(e.cancelled ? 'Payment cancelled' : errMsg(e), 'error'); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Header title="My Wallet" />
      <FlashList
        data={txns}
        keyExtractor={(t) => t._id}
        ListHeaderComponent={(
          <View>
            <LinearGradient colors={[colors.primary, '#2F7A43']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
              <Text style={styles.label}>Available Balance</Text>
              <Text style={styles.balance}>{rupees(head.data?.balance || 0)}</Text>
              <Button title="Add Money" icon="add" variant="white" small onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
            </LinearGradient>
            <Text style={[font.h3, { marginHorizontal: 16, marginTop: 20, marginBottom: 10 }]}>Transactions</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 12 }}>
              {FILTERS.map(([k, l]) => <Chip key={k} label={l} active={reason === k} onPress={() => setReason(k)} />)}
            </ScrollView>
          </View>
        )}
        renderItem={({ item: t }) => (
          <View style={styles.txn}>
            <View style={[styles.icon, { backgroundColor: t.type === 'credit' ? colors.primarySoft : colors.redSoft }]}>
              <Ionicons name={t.type === 'credit' ? 'arrow-down' : 'arrow-up'} size={18} color={t.type === 'credit' ? colors.primary : colors.red} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={font.label}>{t.note || LABEL[t.reason] || t.reason}</Text>
              <Text style={font.small}>{dateTime(t.createdAt)}{t.status !== 'success' ? ` · ${t.status}` : ''}</Text>
            </View>
            <Text style={[font.h3, { color: t.type === 'credit' ? colors.primary : colors.text }]}>{t.type === 'credit' ? '+' : '−'}{rupees(t.amount)}</Text>
          </View>
        )}
        onEndReached={list.loadMore}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={colors.primary} style={{ margin: 16 }} /> : <View style={{ height: 30 }} />}
        ListEmptyComponent={list.isLoading ? <View style={{ padding: 16, gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={60} radius={14} />)}</View> : <EmptyState icon="wallet-outline" title="No transactions yet" />}
      />
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)}><View style={{ flex: 1, backgroundColor: colors.overlay }} /></Pressable>
          <View style={styles.sheet}>
            <Text style={font.h2}>Add Money</Text>
            <Input value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, '').slice(0, 5))} keyboardType="number-pad" left={<Text style={font.h3}>₹</Text>} style={{ marginTop: 16 }} inputStyle={{ fontSize: 22, fontWeight: '800' }} />
            <Row style={{ marginVertical: 14 }}>{QUICK.map((q) => <Chip key={q} label={`₹${q}`} active={Number(amount) === q} onPress={() => setAmount(String(q))} style={{ flex: 1, justifyContent: 'center' }} />)}</Row>
            <Button title={`Add ₹${amount || 0}`} onPress={add} loading={busy} disabled={!amount} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}
const styles = StyleSheet.create({
  card: { margin: 16, borderRadius: radius.xl, padding: 20 },
  label: { color: '#DDEBD9', fontWeight: '700' },
  balance: { color: '#fff', fontSize: 34, fontWeight: '900', marginTop: 6 },
  txn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: radius.md, ...shadow(1) },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 36 },
});
