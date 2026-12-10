// Verify OTP: 6 boxes backed by one hidden input (supports paste and iOS/Android SMS autofill).
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from 'react-native-reanimated';
import { Screen, Header } from '../../components/Screen';
import { Button } from '../../components/ui';
import { post, errMsg } from '../../api/client';
import { useAuth } from '../../store/auth';
import { finishAuth } from '../../lib/flow';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font, radius } from '../../theme';

const RESEND = 30;

export default function Otp() {
  const { mobile } = useLocalSearchParams();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(RESEND);
  const input = useRef(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);


const verify = async (otp = code) => {
  if (otp.length !== 6 || busy) return;

  setBusy(true);
  setError('');

  try {
    const data = await post('/auth/verify-otp', {
      mobile,
      otp,
    });

    console.log('OTP verified:', data);
    console.log('User:', data?.user);
    console.log('Access Token:', !!data?.accessToken);

    if (!data?.user || !data?.accessToken || !data?.refreshToken) {
      throw new Error('Invalid login response from server');
    }

    await useAuth.getState().signIn(data);

    haptic.success();

    if (data.isNew || !data.user?.name) router.replace('/profile-setup');
    else finishAuth();

  } catch (e) {
    console.error('[OTP Verification Error]', e);

    setError(errMsg(e));
    setCode('');
    haptic.error();

    shake.value = withSequence(
      ...[10, -10, 8, -8, 0].map((v) =>
        withTiming(v, { duration: 50 })
      )
    );

  } finally {
    setBusy(false);
  }
};


  const resend = async () => {
    try { await post('/auth/send-otp', { mobile }); setLeft(RESEND); toast('OTP sent again', 'success'); } catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Header title="" />
      <View style={{ padding: 24, flex: 1 }}>
        <Text style={font.h1}>Verify OTP</Text>
        <Text style={[font.body, { color: colors.muted, marginTop: 8 }]}>Enter the 6-digit code sent to <Text style={{ fontWeight: '800', color: colors.text }}>+91 {mobile}</Text></Text>
        <Pressable onPress={() => input.current?.focus()}>
          <Animated.View style={[styles.boxes, shakeStyle]}>
            {Array.from({ length: 6 }).map((_, i) => {
              const active = i === code.length;
              return (
                <View key={i} style={[styles.box, code[i] && styles.boxFilled, active && styles.boxActive, error && styles.boxErr]}>
                  <Text style={styles.digit}>{code[i] || ''}</Text>
                </View>
              );
            })}
          </Animated.View>
        </Pressable>
        <TextInput
          ref={input} value={code} autoFocus maxLength={6} keyboardType="number-pad" caretHidden
          // iOS reads the code from Messages; Android uses the SMS autofill service
          textContentType="oneTimeCode" autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
          onChangeText={(t) => { const v = t.replace(/\D/g, '').slice(0, 6); setCode(v); setError(''); if (v.length === 6) verify(v); }}
          style={styles.hidden}
        />
        {error ? <Text style={styles.err}>{error}</Text> : null}
        <View style={styles.resend}>
          <Text style={font.small}>Didn’t receive the code? </Text>
          {left > 0 ? <Text style={[font.small, { fontWeight: '700' }]}>Resend in 00:{String(left).padStart(2, '0')}</Text>
            : <Pressable onPress={resend} hitSlop={8}><Text style={styles.link}>Resend OTP</Text></Pressable>}
        </View>
        <Button title="Verify" onPress={() => verify()} loading={busy} disabled={code.length !== 6} style={{ marginTop: 'auto' }} />
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 32 },
  box: { width: 48, height: 56, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  boxFilled: { borderColor: colors.primary },
  boxActive: { borderColor: colors.primary, borderWidth: 2 },
  boxErr: { borderColor: colors.red },
  digit: { fontSize: 22, fontWeight: '800', color: colors.text },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  err: { color: colors.red, marginTop: 12, fontSize: 13 },
  resend: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  link: { color: colors.primary, fontWeight: '800', fontSize: 13 },
});