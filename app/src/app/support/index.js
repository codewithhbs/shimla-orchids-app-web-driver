// Customer Support: hero Chat Now + Live Chat / Call / Email / Help & FAQs / Contact Us.
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen, Header } from '../../components/Screen';
import { Button, Touch } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { colors, font, radius, shadow } from '../../theme';

export default function Support() {
  const { data: site } = useApi('/site-config');
  const phone = site?.contact?.phones?.[0]?.replace(/\s/g, '');
  const email = site?.contact?.supportEmail;
  const wa = site?.contact?.whatsapp;
  const OPTIONS = [
    ['chatbubbles-outline', 'Live Chat', 'Chat with our support team', () => router.push('/support/tickets')],
    ['call-outline', 'Call Us', phone || 'Not available', () => phone && Linking.openURL(`tel:${phone}`)],
    ['mail-outline', 'Email Us', email || 'Not available', () => email && Linking.openURL(`mailto:${email}`)],
    ...(wa ? [['logo-whatsapp', 'WhatsApp', 'Quick replies on WhatsApp', () => Linking.openURL(`https://wa.me/${wa}`)]] : []),
    ['help-circle-outline', 'Help & FAQs', 'Answers to common questions', () => router.push('/support/faqs')],
    ['document-text-outline', 'Contact Us', 'Send us a message', () => router.push('/support/contact')],
  ];
  return (
    <Screen>
      <Header title="Customer Support" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <LinearGradient colors={[colors.primary, '#2F7A43']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>How can we help you?</Text>
            <Text style={styles.heroSub}>{site?.contact?.hours || 'We are here for you every day'}</Text>
            <Button title="Chat Now" small variant="white" icon="chatbubble-ellipses" onPress={() => router.push('/support/new')} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
          </View>
          <Ionicons name="headset" size={72} color={colors.accent} />
        </LinearGradient>
        {OPTIONS.map(([icon, title, sub, onPress]) => (
          <Touch key={title} onPress={onPress} hapticType="tap" style={styles.opt}>
            <View style={styles.icon}><Ionicons name={icon} size={22} color={colors.primary} /></View>
            <View style={{ flex: 1 }}><Text style={font.label}>{title}</Text><Text style={font.small}>{sub}</Text></View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Touch>
        ))}
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.xl, padding: 20, marginBottom: 18 },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '900' },
  heroSub: { color: '#DDEBD9', fontSize: 12, marginTop: 4 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, padding: 14, borderRadius: radius.lg, marginBottom: 10, ...shadow(1) },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
