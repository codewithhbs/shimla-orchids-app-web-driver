// Rider profile: details, vehicle, store, permissions shortcut, app version and logout.
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header } from '../../components/Screen';
import { Touch } from '../../components/ui';
import { useAuth } from '../../store/auth';
import { pushToken } from '../../lib/push';
import { haptic } from '../../lib/haptics';
import { colors, font, radius, shadow } from '../../theme';

function Row({ icon, label, value, onPress, danger }) {
  const Wrap = onPress ? Touch : View;
  return (
    <Wrap onPress={onPress} style={styles.row}>
      <Ionicons name={icon} size={20} color={danger ? colors.red : colors.primary} />
      <Text style={[font.body, { flex: 1 }, danger && { color: colors.red, fontWeight: '700' }]}>{label}</Text>
      {value ? <Text style={font.small} numberOfLines={1}>{value}</Text> : null}
      {onPress && !danger ? <Ionicons name="chevron-forward" size={18} color={colors.faint} /> : null}
    </Wrap>
  );
}

export default function Profile() {
  const { user, profile } = useAuth();
  const initials = (user?.name || 'R').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const logout = () => {
    if (profile?.isOnline) return Alert.alert('You are online', 'Go offline from Home before logging out.');
    Alert.alert('Log out?', 'You will stop receiving orders on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => { haptic.medium(); useAuth.getState().signOut({ pushToken: pushToken() }); } },
    ]);
  };
  const version = `${Constants.expoConfig?.version || ''}${Updates.updateId ? ` (${Updates.updateId.slice(0, 8)})` : ''}`;

  return (
    <Screen>
      <Header title="Profile" back={false} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={styles.card}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>{user?.name || 'Rider'}</Text>
            <Text style={font.small}>+91 {user?.mobile}</Text>
            <View style={[styles.badge, { backgroundColor: profile?.isVerified ? colors.primarySoft : '#FFF4D9' }]}>
              <Ionicons name={profile?.isVerified ? 'shield-checkmark' : 'time'} size={12} color={profile?.isVerified ? colors.primary : '#8A5A00'} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: profile?.isVerified ? colors.primary : '#8A5A00' }}>{profile?.isVerified ? 'Verified' : 'Verification pending'}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.section}>WORK</Text>
        <View style={styles.group}>
          <Row icon="storefront-outline" label="Store" value={profile?.store?.name || '—'} />
          <Row icon="bicycle-outline" label="Vehicle" value={[profile?.vehicleType, profile?.vehicleNumber].filter(Boolean).join(' · ') || '—'} />
          <Row icon="call-outline" label="Call store" value={profile?.store?.mobile} onPress={profile?.store?.mobile ? () => Linking.openURL(`tel:${profile.store.mobile}`) : undefined} />
        </View>

        <Text style={styles.section}>APP</Text>
        <View style={styles.group}>
          <Row icon="notifications-outline" label="Notifications" onPress={() => router.push('/notifications')} />
          <Row icon="shield-outline" label="App permissions" onPress={() => router.push('/setup')} />
          <Row icon="information-circle-outline" label="Version" value={version} />
        </View>

        <View style={[styles.group, { marginTop: 18 }]}>
          <Row icon="log-out-outline" label="Log out" onPress={logout} danger />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border, ...shadow(1) },
  avatar: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: '900' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, marginTop: 6 },
  section: { ...font.small, fontWeight: '800', letterSpacing: 0.6, marginTop: 22, marginBottom: 8, marginLeft: 4 },
  group: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.line },
});
