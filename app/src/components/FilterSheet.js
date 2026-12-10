// Shop filters UI: sticky <FilterBar> of quick chips + <FilterSheet> bottom sheet (sort, price, discount, stock)
// with a live result count, and <NoMatch> empty state.
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { BottomSheetModal, BottomSheetView, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Chip, EmptyState, Row } from './ui';
import { applyFilters, countActive, DISCOUNTS, EMPTY_FILTERS, PRICE_BANDS, SORTS } from '../hooks/useProductFilters';
import { haptic } from '../lib/haptics';
import { colors, font, radius } from '../theme';

export const FilterBar = memo(({ value, onChange, onOpen }) => {
  const n = countActive(value);
  const sort = SORTS.find((s) => s[0] === value.sort);
  const toggle = (k, v) => onChange({ ...value, [k]: value[k] === v ? (typeof v === 'boolean' ? false : k === 'discount' ? 0 : null) : v });
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center' }}>
      <Pressable onPress={onOpen} style={[styles.fBtn, n > 0 && styles.fBtnOn]} accessibilityLabel="Open filters">
        <Ionicons name="options-outline" size={16} color={n > 0 ? '#fff' : colors.text} />
        <Text style={[styles.fText, n > 0 && { color: '#fff' }]}>Filters</Text>
        {n > 0 ? <View style={styles.fCount}><Text style={styles.fCountText}>{n}</Text></View> : null}
      </Pressable>
      <Chip label={sort?.[2] || 'Sort'} icon="swap-vertical" active={value.sort !== 'relevance'} onPress={onOpen} />
      <Chip label="Under ₹100" active={value.price === 'u100'} onPress={() => toggle('price', 'u100')} />
      <Chip label="20%+ off" active={value.discount === 20} onPress={() => toggle('discount', 20)} />
      <Chip label="In stock" active={value.inStock} onPress={() => toggle('inStock', true)} />
    </ScrollView>
  );
});

const Section = ({ title, children }) => (
  <View style={{ marginBottom: 18 }}>
    <Text style={[font.label, { marginBottom: 10, fontSize: 14 }]}>{title}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
  </View>
);

export function FilterSheet({ sheetRef, value, onApply, items = [], done }) {
  const insets = useSafeAreaInsets();
  const [d, setD] = useState(value);
  useEffect(() => { setD(value); }, [value]); // quick chips on the bar change `value` from outside
  const backdrop = useCallback((p) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} />, []);
  const count = useMemo(() => applyFilters(items, d).length, [items, d]);
  const set = (k, v) => { haptic.tap(); setD((s) => ({ ...s, [k]: v })); };
  const apply = () => { onApply(d); sheetRef.current?.dismiss(); };
  const reset = () => { haptic.light(); setD(EMPTY_FILTERS); };
  return (
    <BottomSheetModal ref={sheetRef} backdropComponent={backdrop} enableDynamicSizing
      backgroundStyle={{ backgroundColor: colors.bg, borderRadius: 26 }} handleIndicatorStyle={{ backgroundColor: colors.faint }}>
      <BottomSheetView style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 16 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 16 }}>
          <Text style={font.h2}>Filters</Text>
          <Pressable onPress={reset} hitSlop={8}><Text style={styles.reset}>Reset all</Text></Pressable>
        </Row>
        <Section title="Sort by">
          {SORTS.map(([k, label]) => <Chip key={k} label={label} active={d.sort === k} onPress={() => set('sort', k)} />)}
        </Section>
        <Section title="Price">
          {PRICE_BANDS.map(([k, label]) => <Chip key={k} label={label} active={d.price === k} onPress={() => set('price', d.price === k ? null : k)} />)}
        </Section>
        <Section title="Discount">
          {DISCOUNTS.map((n) => <Chip key={n} label={`${n}% & above`} active={d.discount === n} onPress={() => set('discount', d.discount === n ? 0 : n)} />)}
        </Section>
        <Row style={styles.stock}>
          <View style={{ flex: 1 }}>
            <Text style={font.label}>In stock only</Text>
            <Text style={font.small}>Hide items that are out of stock</Text>
          </View>
          <Switch value={d.inStock} onValueChange={(v) => set('inStock', v)} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
        </Row>
        <Button title={`Show ${count}${done ? '' : '+'} product${count === 1 && done ? '' : 's'}`} onPress={apply} style={{ marginTop: 16 }} />
      </BottomSheetView>
    </BottomSheetModal>
  );
}

export const NoMatch = ({ onReset }) => (
  <EmptyState icon="funnel-outline" title="No products match" text="Try removing a filter or two." action="Clear filters" onAction={onReset} />
);

const styles = StyleSheet.create({
  fBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  fBtnOn: { backgroundColor: colors.text, borderColor: colors.text },
  fText: { fontSize: 13, fontWeight: '700', color: colors.text },
  fCount: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  fCountText: { fontSize: 10, fontWeight: '900', color: colors.text },
  reset: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  stock: { backgroundColor: colors.soft, borderRadius: radius.md, padding: 14, gap: 12 },
});
