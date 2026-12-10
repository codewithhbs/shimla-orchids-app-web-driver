import { memo } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

// Text mark for the rider app ("RIDER" tag under the brand)
export const Logo = memo(({ size = 1, light }) => {
  const c = light ? '#fff' : colors.primary;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name="leaf" size={24 * size} color={c} />
      <View>
        <Text style={{ color: c, fontWeight: '900', fontSize: 16 * size, letterSpacing: 0.5 }}>SHIMLA ORCHARDS</Text>
        <Text style={{ color: light ? '#E7F0E4' : colors.accent, fontSize: 9 * size, fontWeight: '900', letterSpacing: 3 }}>RIDER</Text>
      </View>
    </View>
  );
});
