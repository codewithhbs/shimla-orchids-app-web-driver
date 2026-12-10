import { Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { IconButton, Row } from './ui';
import { colors, font, radius, shadow } from '../theme';

// Delivery partner card with Call / Chat (SMS). tel:/sms: are allowed by LSApplicationQueriesSchemes on iOS.
export function DriverCard({ driver, style }) {
  if (!driver) return null;
  return (
    <View style={[styles.card, style]}>
      <View style={styles.avatar}><Ionicons name="bicycle" size={24} color={colors.primary} /></View>
      <View style={{ flex: 1 }}>
        <Text style={font.h3}>{driver.name || 'Delivery partner'}</Text>
        <Text style={font.small}>Your delivery partner</Text>
      </View>
      <Row gap={10}>
        <IconButton name="chatbubble-ellipses" color={colors.primary} bg={colors.primarySoft} label="Message" onPress={() => Linking.openURL(`sms:${driver.mobile}`)} />
        <IconButton name="call" color="#fff" bg={colors.primary} label="Call" onPress={() => Linking.openURL(`tel:${driver.mobile}`)} />
      </Row>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, ...shadow(2) },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
