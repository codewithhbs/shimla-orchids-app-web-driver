import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Radio, Row } from './ui';
import { colors, font, radius, shadow } from '../theme';

const ICON = { home: 'home', work: 'briefcase', office: 'briefcase' };
export const addressLine = (a) => [a.line1, a.landmark, a.city, a.state, a.pincode].filter(Boolean).join(', ');

export const AddressCard = memo(({ a, selected, onPress, right }) => (
  <Pressable onPress={onPress} style={[styles.card, selected && styles.on]}>
    {onPress && selected !== undefined ? <Radio on={selected} /> : null}
    <View style={styles.icon}><Ionicons name={ICON[(a.label || '').toLowerCase()] || 'location'} size={18} color={colors.primary} /></View>
    <View style={{ flex: 1 }}>
      <Row gap={6}>
        <Text style={font.h3}>{a.label || 'Address'}</Text>
        {a.isDefault && <View style={styles.def}><Text style={styles.defText}>Default</Text></View>}
      </Row>
      <Text style={[font.label, { marginTop: 4 }]}>{a.name} · {a.mobile}</Text>
      <Text style={[font.small, { marginTop: 2, lineHeight: 18 }]}>{addressLine(a)}</Text>
      {a.serviceArea === null && <Text style={styles.warn}>Outside delivery area</Text>}
    </View>
    {right}
  </Pressable>
));
const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, marginBottom: 12, borderWidth: 1.5, borderColor: 'transparent', ...shadow(1) },
  on: { borderColor: colors.primary, backgroundColor: '#F7FBF5' },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  def: { backgroundColor: colors.accentSoft, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  defText: { fontSize: 10, fontWeight: '800', color: '#9A6A00' },
  warn: { color: colors.red, fontSize: 11, fontWeight: '700', marginTop: 4 },
});
