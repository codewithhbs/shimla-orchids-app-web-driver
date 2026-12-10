// Apply Coupon: banner, manual code entry, list of public coupons with Apply / Applied · Remove.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { Screen, Header, Footer } from '../components/Screen';
import { Button, Card, Input, Row, Skeleton, EmptyState } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { useCheckout } from '../store/checkout';
import { useCart } from '../store/cart';
import { storeParams } from '../store/location';
import { rupees } from '../lib/format';
import { haptic } from '../lib/haptics';
import { toast } from '../components/Toast';
import { colors, font, radius } from '../theme';

export const couponText = (c) => c.title || (c.type === 'percent' ? `${c.value}% OFF${c.maxDiscount ? ` up to ${rupees(c.maxDiscount)}` : ''}` : `Flat ${rupees(c.value)} OFF`);

export default function Coupons() {
  const browse = useLocalSearchParams().browse === '1'; // "Offers & Discounts" mode: copy codes instead of applying
  const { data, isLoading } = useApi('/coupons', storeParams());
  const applied = useCheckout((s) => s.coupon);
  const subtotal = useCart((s) => s.subtotal);
  const [code, setCode] = useState('');

  const apply = (c) => {
    if (c.minOrder && subtotal < c.minOrder) { haptic.warn(); return toast(`Add items worth ${rupees(c.minOrder - subtotal)} more to use ${c.code}`, 'error'); }
    useCheckout.getState().set({ coupon: c.code });
    haptic.success();
    toast(`${c.code} applied`, 'success');
  };
  const copy = async (c) => { await Clipboard.setStringAsync(c.code); haptic.success(); toast(`Code ${c.code} copied`, 'success'); };

  return (
    <Screen>
      <Header title={browse ? 'Offers & Discounts' : 'Apply Coupon'} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={[colors.primary, '#2F7A43']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Fresh Savings{'\n'}Every Day!</Text>
            <Text style={styles.bannerSub}>Grab the best deals on fruits & veggies</Text>
          </View>
          <Ionicons name="gift" size={64} color={colors.accent} />
        </LinearGradient>
        {!browse && (
          <Row style={{ marginBottom: 16 }}>
            <Input value={code} onChangeText={(t) => setCode(t.toUpperCase().replace(/\s/g, ''))} placeholder="Enter coupon code" autoCapitalize="characters" style={{ flex: 1 }} />
            <Button title="Apply" small disabled={code.length < 3} onPress={() => { useCheckout.getState().set({ coupon: code }); haptic.light(); router.back(); }} style={{ height: 52 }} />
          </Row>
        )}
        <Text style={[font.h3, { marginBottom: 10 }]}>Available Coupons</Text>
        {isLoading ? [0, 1, 2].map((i) => <Skeleton key={i} height={96} radius={16} style={{ marginBottom: 10 }} />) : !data?.length ? (
          <EmptyState icon="pricetags-outline" title="No offers right now" text="Check back soon for fresh deals." />
        ) : data.map((c) => {
          const on = applied === c.code;
          return (
            <Card key={c._id} style={[styles.coupon, on && { borderColor: colors.primary }]}>
              <View style={styles.left}><Ionicons name="pricetag" size={22} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.code}>{c.code}</Text>
                <Text style={font.label}>{couponText(c)}</Text>
                <Text style={font.small}>{c.description || (c.minOrder ? `On orders above ${rupees(c.minOrder)}` : 'No minimum order')}</Text>
              </View>
              {browse ? <Button small variant="soft" title="Copy" icon="copy-outline" onPress={() => copy(c)} />
                : on ? (
                  <View style={{ alignItems: 'flex-end' }}>
                    <Row gap={4}><Ionicons name="checkmark-circle" size={16} color={colors.primary} /><Text style={styles.applied}>Applied</Text></Row>
                    <Text onPress={() => useCheckout.getState().set({ coupon: null })} style={styles.remove}>Remove</Text>
                  </View>
                ) : <Button small variant="outline" title="Apply" onPress={() => apply(c)} />}
            </Card>
          );
        })}
      </ScrollView>
      {!browse && <Footer><Button title="Done" onPress={() => router.back()} /></Footer>}
    </Screen>
  );
}
const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: 18, flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  bannerTitle: { color: '#fff', fontSize: 20, fontWeight: '900' },
  bannerSub: { color: '#DDEBD9', fontSize: 12, marginTop: 6 },
  coupon: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10, borderWidth: 1.5, borderColor: 'transparent' },
  left: { width: 46, height: 46, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  code: { fontSize: 12, fontWeight: '900', color: colors.primary, letterSpacing: 1, marginBottom: 2 },
  applied: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  remove: { color: colors.red, fontWeight: '700', fontSize: 12, marginTop: 4 },
});
