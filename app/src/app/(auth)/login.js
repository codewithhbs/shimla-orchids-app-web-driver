// Login with mobile number → OTP (Zepto style: hero image, outlined phone field, Continue).
// Customers authenticate by mobile OTP only, so no social sign-in.
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Screen } from '../../components/Screen';
import { Button } from '../../components/ui';
import { usePrefs } from '../../store/prefs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { post, errMsg } from '../../api/client';
import { haptic } from '../../lib/haptics';
import { colors, font } from '../../theme';

const HERO = require('../../../assets/im.webp');

export default function Login() {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState(true);
  const input = useRef(null);
  const valid = /^[6-9]\d{9}$/.test(mobile);

  const send = async () => {
    if (busy) return;
    if (!valid) { setError('Enter a valid 10-digit mobile number'); haptic.error(); return; }
    setBusy(true); setError('');
    try {
      await post('/auth/send-otp', { mobile });
      haptic.success();
      router.push({ pathname: '/otp', params: { mobile } });
    } catch (e) {
      // 429 = resend cooldown still running for this number: an OTP was already sent, go verify it
      if (e.response?.status === 429 && /wait/i.test(errMsg(e))) { router.push({ pathname: '/otp', params: { mobile } }); return; }
      setError(errMsg(e)); haptic.error();
    } finally { setBusy(false); }
  };

  // Skip: browse as a guest. When opened by a login gate inside the app, just go back.
  const skip = () => {
    haptic.tap();
    if (router.canGoBack()) { router.back(); return; }
    usePrefs.getState().set({ guest: true });
    router.replace('/(tabs)');
  };

  const border = error ? colors.red : focus ? colors.text : colors.border;

  return (
    <Screen edges={['bottom']} statusBar="dark" bg="#fff">
      <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[styles.hero, { height: Math.min(height * 0.36, 320) }]}>
          <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
          <Pressable onPress={skip} hitSlop={10} style={[styles.skip, { top: insets.top + 10 }]} accessibilityLabel="Skip login">
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>

        <Animated.View entering={FadeInDown.duration(380)} style={styles.body}>
          <Text style={styles.title}>Fresh Fruits & Vegetables delivered in <Text style={{ color: colors.primary }}>minutes</Text></Text>

          <Pressable onPress={() => input.current?.focus()} style={[styles.field, { borderColor: border }]}>
            <Text style={[styles.label, error && { color: colors.red }]}>Enter Phone Number <Text style={{ color: colors.red }}>*</Text></Text>
            <View style={styles.cc}>
              <Text style={styles.flag}>🇮🇳</Text>
              <Text style={styles.code}>+91</Text>
            </View>
            <TextInput
              ref={input}
              value={mobile}
              onChangeText={(t) => { setMobile(t.replace(/\D/g, '').slice(0, 10)); setError(''); }}
              onFocus={() => setFocus(true)}
              onBlur={() => setFocus(false)}
              placeholder="Enter Phone Number"
              placeholderTextColor={colors.faint}
              keyboardType="number-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              maxLength={10}
              autoFocus
              selectionColor={colors.primary}
              onSubmitEditing={send}
              returnKeyType="done"
              style={styles.input}
            />
          </Pressable>
          {error ? <Animated.Text entering={FadeIn.duration(150)} style={styles.err}>{error}</Animated.Text> : null}

          <Button title="Continue" onPress={send} loading={busy} disabled={!valid} style={{ marginTop: 18 }} />

          <Text style={styles.terms}>
            By continuing, you agree to our{'\n'}
            <Text style={styles.link} onPress={() => router.push('/page/terms-and-conditions')}>Terms of Use</Text>
            {' & '}
            <Text style={styles.link} onPress={() => router.push('/page/privacy-policy')}>Privacy Policy</Text>
          </Text>
        </Animated.View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  skip: { position: 'absolute', right: 16, backgroundColor: '#fff', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  skipText: { color: colors.primary, fontWeight: '900', fontSize: 15 },
  hero: { width: '100%', borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden', backgroundColor: colors.primarySoft },
  body: { paddingHorizontal: 20, paddingTop: 36, paddingBottom: 20 },
  title: { ...font.h1, fontSize: 25, fontWeight: '900', color: colors.text, marginBottom: 28 },
  field: { flexDirection: 'row', alignItems: 'center', height: 58, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, gap: 10 },
  label: { position: 'absolute', top: -10, left: 12, backgroundColor: '#fff', paddingHorizontal: 5, fontSize: 12.5, fontWeight: '600', color: colors.muted },
  cc: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 10, borderRightWidth: 1, borderRightColor: colors.border },
  flag: { fontSize: 20 },
  code: { fontSize: 16, fontWeight: '800', color: colors.text },
  input: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text, paddingVertical: 0, letterSpacing: 0.4 },
  err: { color: colors.red, fontSize: 12.5, fontWeight: '600', marginTop: 8, marginLeft: 4 },
  terms: { ...font.small, textAlign: 'center', marginTop: 26, lineHeight: 20 },
  link: { color: colors.primary, fontWeight: '800' },
});