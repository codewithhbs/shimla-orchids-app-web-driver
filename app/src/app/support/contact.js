// Contact Us: phone, email, address cards + Send Message form (→ admin Contact Enquiries).
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header } from '../../components/Screen';
import { Button, Input, Touch } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../store/auth';
import { post, errMsg } from '../../api/client';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font, radius, shadow } from '../../theme';

export default function Contact() {
  const { data: site } = useApi('/site-config');
  const user = useAuth((s) => s.user);
  const c = site?.contact || {};
  const [f, setF] = useState({ name: user?.name || '', email: user?.email || '', message: '' });
  const [busy, setBusy] = useState(false);
  const rows = [
    ['call', 'Phone', c.phones?.[0], () => c.phones?.[0] && Linking.openURL(`tel:${c.phones[0].replace(/\s/g, '')}`)],
    ['mail', 'Email', c.supportEmail, () => c.supportEmail && Linking.openURL(`mailto:${c.supportEmail}`)],
    ['location', 'Address', c.address, () => c.mapUrl && Linking.openURL(c.mapUrl)],
  ].filter((r) => r[2]);

  const send = async () => {
    if (f.name.trim().length < 2 || f.message.trim().length < 5) return toast('Please add your name and a message', 'error');
    setBusy(true);
    try {
      await post('/enquiries', { type: 'contact', name: f.name.trim(), mobile: user?.mobile, email: f.email.trim(), subject: 'App enquiry', message: f.message.trim() });
      haptic.success(); toast('Message sent. We’ll get back to you soon!', 'success'); router.back();
    } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Header title="Contact Us" />
      <KeyboardAwareScrollView bottomOffset={40} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {rows.map(([icon, label, value, onPress]) => (
          <Touch key={label} onPress={onPress} style={styles.row}>
            <View style={styles.icon}><Ionicons name={icon} size={20} color={colors.primary} /></View>
            <View style={{ flex: 1 }}><Text style={font.small}>{label}</Text><Text style={font.label}>{value}</Text></View>
          </Touch>
        ))}
        {c.hours ? <Text style={[font.small, { textAlign: 'center', marginVertical: 8 }]}>Open {c.hours}</Text> : null}
        <Text style={[font.h3, { marginTop: 16, marginBottom: 12 }]}>Send us a message</Text>
        <View style={{ gap: 12 }}>
          <Input placeholder="Your name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
          <Input placeholder="Email (optional)" value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" />
          <Input placeholder="How can we help?" value={f.message} onChangeText={(v) => setF({ ...f, message: v })} multiline maxLength={2000} inputStyle={{ minHeight: 110, textAlignVertical: 'top' }} />
          <Button title="Send Message" icon="send" onPress={send} loading={busy} />
        </View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, padding: 14, borderRadius: radius.lg, marginBottom: 10, ...shadow(1) },
  icon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
