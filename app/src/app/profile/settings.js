// Settings: notifications toggle, theme/language (fixed for now), legal pages, about + version, logout,
// delete account (required by App Store guideline 5.1.1(v)).
import { Alert, ScrollView, StyleSheet, Switch, Text, View, Platform } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Screen, Header } from '../../components/Screen';
import { Touch, Button } from '../../components/ui';
import { usePrefs } from '../../store/prefs';
import { useAuth } from '../../store/auth';
import { del, errMsg } from '../../api/client';
import { pushToken } from '../../lib/push';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font, radius, shadow } from '../../theme';

const Row = ({ icon, label, value, onPress, right, danger }) => (
  <Touch onPress={onPress} disabled={!onPress && !right} style={styles.row} scale={onPress ? 0.98 : 1}>
    <View style={[styles.icon, danger && { backgroundColor: colors.redSoft }]}><Ionicons name={icon} size={19} color={danger ? colors.red : colors.primary} /></View>
    <Text style={[font.label, { flex: 1 }, danger && { color: colors.red }]}>{label}</Text>
    {value ? <Text style={font.small}>{value}</Text> : null}
    {right || (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null)}
  </Touch>
);

export default function Settings() {
  const notifications = usePrefs((s) => s.notifications);
  const version = Constants.expoConfig?.version || '1.0.0';
  const build = Updates.updateId ? ` · ${Updates.updateId.slice(0, 7)}` : '';

  const logout = () => Alert.alert('Log out?', 'You can log in again anytime with your mobile number.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: async () => { haptic.medium(); await useAuth.getState().signOut({ pushToken: pushToken() }); router.replace('/login'); } },
  ]);
  const remove = () => Alert.alert('Delete account?', 'Your profile, addresses and saved data will be removed. Past orders are kept for legal records.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => {
      try { await del('/me'); await useAuth.getState().signOut({ remote: false }); toast('Account deleted', 'success'); router.replace('/login'); } catch (e) { toast(errMsg(e), 'error'); }
    } },
  ]);

  return (
    <Screen>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={styles.group}>Preferences</Text>
        <Row icon="notifications-outline" label="Notifications" right={(
          <Switch value={notifications} onValueChange={(v) => { haptic.tap(); usePrefs.getState().set({ notifications: v }); }}
            trackColor={{ true: colors.primary, false: colors.border }} thumbColor={Platform.OS === 'android' ? '#fff' : undefined} ios_backgroundColor={colors.border} />
        )} />
        <Row icon="color-palette-outline" label="Theme" value="Light" />
        <Row icon="language-outline" label="Language" value="English" />
        <Text style={styles.group}>About</Text>
        <Row icon="shield-checkmark-outline" label="Privacy Policy" onPress={() => router.push('/page/privacy-policy')} />
        <Row icon="document-text-outline" label="Terms & Conditions" onPress={() => router.push('/page/terms-and-conditions')} />
        <Row icon="information-circle-outline" label="About Us" value={`v${version}${build}`} onPress={() => router.push('/page/about-us')} />
        <Button title="Logout" icon="log-out-outline" variant="outline" onPress={logout} style={{ marginTop: 24 }} />
        <Button title="Delete Account" variant="ghost" textStyle={{ color: colors.red, fontSize: 14 }} onPress={remove} style={{ marginTop: 4 }} />
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  group: { ...font.small, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.md, marginBottom: 8, minHeight: 56, ...shadow(1) },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
