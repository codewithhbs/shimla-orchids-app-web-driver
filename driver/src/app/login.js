// Rider login: mobile → OTP. Riders are created by admin; unknown numbers get "Not registered".
// Zepto-style: full-bleed illustration (assets/rider.webp) with rounded bottom corners, headline,
// floating-label phone field and a Continue button. The image stays visible while the keyboard is open.
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Screen } from '../components/Screen';
import { Touch } from '../components/ui';
import { ActivityIndicator } from 'react-native';
import { post, errMsg } from '../api/client';
import { haptic } from '../lib/haptics';
import { useInsets, useKeyboardVisible } from '../hooks/useInsets';
import { colors, radius } from '../theme';

const RIDER = require('../../assets/rider.webp');

export default function Login() {
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState(false);
  const valid = /^[6-9]\d{9}$/.test(mobile);
  const { height } = useWindowDimensions();
  const { top, bottom } = useInsets();
  const kb = useKeyboardVisible();
  const heroH = Math.round(Math.min(Math.max(height * 0.3, 190), 300)) + top; // image runs under the status bar

  const send = async () => {
    if (!valid) { setError('Enter a valid 10-digit mobile number'); haptic.error(); return; }
    setBusy(true); setError('');
    try {
      await post('/auth/send-otp', { mobile });
      haptic.success();
      router.push({ pathname: '/otp', params: { mobile } });
    } catch (e) {
      // 429 = resend cooldown still running for this number: an OTP was already sent, go verify it
      if (e.response?.status === 429 && /wait/i.test(errMsg(e))) return router.push({ pathname: '/otp', params: { mobile } });
      setError(errMsg(e)); haptic.error();
    } finally { setBusy(false); }
  };

  const border = error ? colors.red : focus ? colors.text : colors.border;

  return (
    <Screen edges={[]} statusBar="dark">
      <KeyboardAwareScrollView bottomOffset={16} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[styles.hero, { height: heroH }]}>
          <Image source={RIDER} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityLabel="Delivery rider" />
        </View>

        <Animated.View entering={FadeInDown.duration(350)} style={[styles.body, { paddingBottom: kb ? 16 : bottom + 16 }]}>
          <Text style={styles.title}>Start delivering in <Text style={{ color: colors.primary }}>minutes</Text></Text>

          <View style={[styles.field, { borderColor: border }]}>
            <Text style={styles.label}>Enter Phone Number <Text style={{ color: colors.red }}>*</Text></Text>
            <View style={styles.cc}><Text style={styles.flag}>🇮🇳</Text><Text style={styles.code}>+91</Text></View>
            <View style={styles.sep} />
            <TextInput
              value={mobile} onChangeText={(t) => { setMobile(t.replace(/\D/g, '').slice(0, 10)); setError(''); }}
              placeholder="Enter Phone Number" placeholderTextColor={colors.faint} keyboardType="number-pad"
              textContentType="telephoneNumber" autoComplete="tel" maxLength={10} autoFocus returnKeyType="done"
              onSubmitEditing={send} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} selectionColor={colors.primary}
              style={styles.input} />
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Touch onPress={send} disabled={!valid || busy} hapticType="light" accessibilityRole="button"
            style={[styles.btn, valid && styles.btnOn, (!valid || busy) && { opacity: 1 }]}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={[styles.btnText, valid && { color: '#fff' }]}>Continue</Text>}
          </Touch>

          <Text style={styles.terms}>Not registered? Ask your store manager to add you as a delivery partner.</Text>
        </Animated.View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', overflow: 'hidden', backgroundColor: colors.soft },
  body: { flex: 1, paddingHorizontal: 18, paddingTop: 32 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.4, marginBottom: 28 },
  field: { flexDirection: 'row', alignItems: 'center', height: 58, borderWidth: 1.5, borderRadius: radius.lg, paddingHorizontal: 14 },
  label: { position: 'absolute', top: -10, left: 14, paddingHorizontal: 4, backgroundColor: colors.bg, fontSize: 12.5, color: colors.muted },
  cc: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flag: { fontSize: 22 },
  code: { fontSize: 17, fontWeight: '600', color: colors.text },
  sep: { width: 1.5, height: 24, backgroundColor: colors.border, marginHorizontal: 12 },
  input: { flex: 1, fontSize: 17, color: colors.text, paddingVertical: 0 },
  error: { color: colors.red, fontSize: 12.5, marginTop: 8, marginLeft: 4 },
  btn: { height: 54, borderRadius: radius.lg, backgroundColor: '#EBEEF2', alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  btnOn: { backgroundColor: colors.primary },
  btnText: { fontSize: 17, fontWeight: '700', color: '#8A94A6' },
  terms: { fontSize: 13, color: colors.muted, textAlign: 'center', lineHeight: 19, marginTop: 24, paddingHorizontal: 12 },
});