// Permission checklist before the first shift (and from Profile → "App permissions").
// Location "all the time" is required (Play/App Store need this in-app disclosure before asking);
// the Android extras make new-order alerts reliable: pop-up over apps, full-screen alerts, no battery kill.
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header, Footer } from '../components/Screen';
import { Button } from '../components/ui';
import { mmkv } from '../lib/storage';
import { haptic } from '../lib/haptics';
import { toast } from '../components/Toast';
import { DriverAlert } from '../../modules/driver-alert';
import { colors, font, radius, shadow } from '../theme';

const android = Platform.OS === 'android';

async function readState() {
  const [fg, bg, n] = await Promise.all([Location.getForegroundPermissionsAsync(), Location.getBackgroundPermissionsAsync(), Notifications.getPermissionsAsync()]);
  return {
    location: fg.granted,
    background: bg.granted,
    notifications: n.granted,
    overlay: DriverAlert.canDrawOverlays(),
    fullscreen: DriverAlert.canUseFullScreenIntent(),
    battery: DriverAlert.isIgnoringBatteryOptimizations(),
  };
}

export default function Setup() {
  const [st, setSt] = useState(null);
  const first = !mmkv.getBoolean('setup.done');
  const reload = useCallback(() => readState().then(setSt).catch(() => {}), []);
  useEffect(() => {
    reload();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') reload(); }); // back from Settings
    return () => sub.remove();
  }, [reload]);

  const items = [
    { key: 'location', icon: 'navigate', title: 'Location', text: 'To navigate to the store and the customer.', required: true,
      fix: async () => { const r = await Location.requestForegroundPermissionsAsync(); if (!r.granted && !r.canAskAgain) Linking.openSettings(); } },
    { key: 'background', icon: 'locate', title: 'Location – Allow all the time', required: true,
      text: 'Shimla Orchids Rider collects your location while you are online, even when the app is closed or not in use, to send you nearby orders and let customers track their delivery live. It stops when you go offline.',
      fix: async () => {
        const fg = await Location.requestForegroundPermissionsAsync();
        if (!fg.granted) return toast('Allow location first', 'error');
        const r = await Location.requestBackgroundPermissionsAsync();
        if (!r.granted && android) toast('Choose "Allow all the time"', 'info');
      } },
    { key: 'notifications', icon: 'notifications', title: 'Notifications', text: 'New order alerts and updates.', required: true,
      fix: async () => { await Notifications.requestPermissionsAsync(); } },
    android && { key: 'overlay', icon: 'albums', title: 'Display over other apps', text: 'Opens the app automatically for a new order and shows the floating bubble.',
      fix: () => DriverAlert.openOverlaySettings() },
    android && { key: 'fullscreen', icon: 'phone-portrait', title: 'Full-screen alerts', text: 'Shows new orders on the lock screen like an incoming call.',
      fix: () => DriverAlert.openFullScreenIntentSettings() },
    android && { key: 'battery', icon: 'battery-charging', title: 'Unrestricted battery', text: 'Stops the phone from killing the app while you are online. Select "Not optimised" / "Unrestricted".',
      fix: () => DriverAlert.openBatterySettings() },
  ].filter(Boolean);

  const ready = st && items.filter((i) => i.required).every((i) => st[i.key]);
  const done = () => { mmkv.set('setup.done', true); haptic.success(); if (first) router.replace('/(tabs)'); else router.back(); };

  return (
    <Screen>
      <Header title="App permissions" back={!first} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <Text style={[font.body, { color: colors.muted, marginBottom: 16 }]}>Allow these so you never miss an order. Required ones are needed to go online.</Text>
        {items.map((i) => {
          const ok = st?.[i.key];
          return (
            <Pressable key={i.key} onPress={() => !ok && (haptic.tap(), i.fix())} style={[styles.item, ok && styles.ok]} accessibilityRole="button">
              <View style={[styles.icon, ok && { backgroundColor: colors.primary }]}><Ionicons name={i.icon} size={20} color={ok ? '#fff' : colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={font.label}>{i.title}{i.required ? <Text style={{ color: colors.red }}> *</Text> : null}</Text>
                <Text style={[font.small, { marginTop: 3, lineHeight: 17 }]}>{i.text}</Text>
              </View>
              {ok ? <Ionicons name="checkmark-circle" size={24} color={colors.primary} /> : <Text style={styles.allow}>Allow</Text>}
            </Pressable>
          );
        })}
      </ScrollView>
      <Footer>
        <Button title={ready ? 'Continue' : 'Allow required permissions'} disabled={!ready} onPress={done} />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border, ...shadow(1) },
  ok: { borderColor: colors.primarySoft },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  allow: { color: colors.primary, fontWeight: '800' },
});
