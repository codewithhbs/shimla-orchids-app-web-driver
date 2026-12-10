import { memo } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import { useApi } from '../hooks/useApi';

// Uses the logo uploaded in admin (site config) and falls back to a text mark.
export const Logo = memo(({ size = 1, light }) => {
  const { data } = useApi('/site-config');
  const src = light ? data?.brand?.logoDark || data?.brand?.logo : data?.brand?.logo;
  if (src) return <Image source={src} style={{ width: 150 * size, height: 44 * size }} contentFit="contain" />;
  const c = light ? '#fff' : colors.primary;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name="leaf" size={24 * size} color={light ? '#fff' : colors.primary} />
      <View>
        <Text style={{ color: c, fontWeight: '900', fontSize: 16 * size, letterSpacing: 0.5 }}>{(data?.brand?.name || 'Shimla Orchards').toUpperCase()}</Text>
        <Text style={{ color: light ? '#E7F0E4' : colors.muted, fontSize: 8.5 * size, fontWeight: '700', letterSpacing: 1 }}>{(data?.brand?.tagline || 'Eat Fresh, Stay Healthy').toUpperCase()}</Text>
      </View>
    </View>
  );
});
