// "Refund to Razorpay or wallet?" radio list, used on cancel and refund-request screens.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Radio } from './ui';
import { haptic } from '../lib/haptics';
import { colors, font, radius } from '../theme';

const OPTIONS = {
  wallet: ['Shimla Wallet', 'Instant once approved'],
  original: ['Razorpay (original payment)', '5–7 working days'],
};

export function DestinationPicker({ options, value, onChange }) {
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={[font.h3, { marginBottom: 8 }]}>Where should we send the money?</Text>
      {options.map((key) => (
        <Pressable key={key} onPress={() => { haptic.tap(); onChange(key); }} style={[styles.opt, value === key && styles.on]}>
          <Radio on={value === key} />
          <View style={{ flex: 1 }}>
            <Text style={font.label}>{OPTIONS[key][0]}</Text>
            <Text style={font.small}>{OPTIONS[key][1]}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, padding: 14, borderRadius: radius.md, marginBottom: 8, borderWidth: 1.5, borderColor: 'transparent' },
  on: { borderColor: colors.primary },
});
