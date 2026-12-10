import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font } from '../theme';

// Vertical status timeline. steps: [{ key, title, sub, done, active }]
export function Timeline({ steps }) {
  return (
    <View>
      {steps.map((s, i) => (
        <View key={s.key} style={styles.row}>
          <View style={{ alignItems: 'center' }}>
            <View style={[styles.dot, s.done && styles.done, s.active && styles.active]}>
              {s.done ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
            </View>
            {i < steps.length - 1 && <View style={[styles.line, s.done && steps[i + 1].done && { backgroundColor: colors.primary }]} />}
          </View>
          <View style={{ flex: 1, paddingBottom: 18 }}>
            <Text style={[font.label, !s.done && !s.active && { color: colors.faint }]}>{s.title}</Text>
            {s.sub ? <Text style={font.small}>{s.sub}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  done: { backgroundColor: colors.primary, borderColor: colors.primary },
  active: { borderColor: colors.primary, borderWidth: 3 },
  line: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 2 },
});
