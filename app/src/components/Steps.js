import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

const STEPS = ['Address', 'Slot', 'Summary', 'Payment'];
export function Steps({ step }) {
  return (
    <View style={styles.row}>
      {STEPS.map((s, i) => (
        <View key={s} style={styles.item}>
          <View style={[styles.dot, i <= step && styles.on]}><Text style={[styles.num, i <= step && { color: '#fff' }]}>{i + 1}</Text></View>
          <Text style={[styles.label, i <= step && { color: colors.primary }]}>{s}</Text>
          {i < STEPS.length - 1 && <View style={[styles.bar, i < step && { backgroundColor: colors.primary }]} />}
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: 20, paddingBottom: 6 },
  item: { flex: 1, alignItems: 'center' },
  dot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  on: { backgroundColor: colors.primary },
  num: { fontSize: 11, fontWeight: '800', color: colors.muted },
  label: { fontSize: 11, fontWeight: '700', color: colors.faint, marginTop: 4 },
  bar: { position: 'absolute', top: 11, left: '60%', right: '-40%', height: 2, backgroundColor: colors.border },
});
