// "Select Weight" bottom sheet (design screen). One instance mounted in the root layout and opened
// imperatively from any product card, so lists don't each mount their own sheet.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { BottomSheetModal, BottomSheetView, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { create } from 'zustand';
import { colors, radius, font } from '../theme';
import { rupees, offPercent } from '../lib/format';
import { useCart } from '../store/cart';
import { Button, OffBadge, QtyStepper, Radio, Row } from './ui';
import { haptic } from '../lib/haptics';
import { toast } from './Toast';

const useSheet = create(() => ({ product: null }));
export const openWeightSheet = (product) => useSheet.setState({ product });

export function WeightSheet() {
  const product = useSheet((s) => s.product);
  const ref = useRef(null);
  const insets = useSafeAreaInsets();
  const [variant, setVariant] = useState(null);
  const [qty, setQty] = useState(1);
  const cartQty = useCart((s) => s.qty);
  const set = useCart((s) => s.setQty);

  useEffect(() => {
    if (!product) return;
    const v = product.variants.find((x) => x.available > 0) || product.variants[0];
    setVariant(v); setQty(cartQty[String(v?._id)] || 1);
    ref.current?.present();
    haptic.light();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  const backdrop = useCallback((p) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} />, []);
  const choose = (v) => { haptic.tap(); setVariant(v); setQty(cartQty[String(v._id)] || 1); };
  const add = () => {
    set(variant._id, qty, { name: product.name, label: variant.label, image: product.images?.[0], price: variant.price, mrp: variant.mrp });
    toast(`${product.name} (${variant.label}) added`, 'success');
    ref.current?.dismiss();
  };
  const total = useMemo(() => (variant ? variant.price * qty : 0), [variant, qty]);

  return (
    <BottomSheetModal ref={ref} backdropComponent={backdrop} enableDynamicSizing onDismiss={() => useSheet.setState({ product: null })}
      backgroundStyle={{ backgroundColor: colors.bg, borderRadius: 26 }} handleIndicatorStyle={{ backgroundColor: colors.faint }}>
      <BottomSheetView style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 16 }}>
        {product && (
          <>
            <Row style={{ marginBottom: 16 }} gap={12}>
              <Image source={product.images?.[0]} style={styles.img} contentFit="contain" />
              <View style={{ flex: 1 }}>
                <Text style={font.h3} numberOfLines={2}>{product.name}</Text>
                <Text style={font.small}>Select weight</Text>
              </View>
            </Row>
            {product.variants.map((v) => {
              const on = variant?._id === v._id;
              const off = offPercent(v.mrp, v.price);
              return (
                <Pressable key={v._id} disabled={v.available <= 0} onPress={() => choose(v)} style={[styles.opt, on && styles.optOn, v.available <= 0 && { opacity: 0.45 }]}>
                  <Radio on={on} />
                  <Text style={[font.label, { flex: 1 }]}>{v.label}{v.available <= 0 ? ' · Out of stock' : ''}</Text>
                  <OffBadge percent={off} />
                  <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
                    <Text style={font.h3}>{rupees(v.price)}</Text>
                    {off > 0 && <Text style={styles.mrp}>{rupees(v.mrp)}</Text>}
                  </View>
                </Pressable>
              );
            })}
            <Row style={{ marginTop: 12, justifyContent: 'space-between' }}>
              <QtyStepper value={qty} max={Math.min(50, variant?.available || 1)} onChange={(q) => q >= 1 && setQty(q)} />
              <Button title={`Add · ${rupees(total)}`} onPress={add} disabled={!variant || variant.available <= 0} style={{ flex: 1, marginLeft: 12 }} />
            </Row>
          </>
        )}
      </BottomSheetView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  img: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: '#F4F6F3' },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginBottom: 10, borderWidth: 1.5, borderColor: colors.border },
  optOn: { borderColor: colors.primary, backgroundColor: '#F4F9F2' },
  mrp: { fontSize: 11, color: colors.faint, textDecorationLine: 'line-through' },
});
