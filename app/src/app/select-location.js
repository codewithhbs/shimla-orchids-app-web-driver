// Select Location: green header + search, draggable map with pin, current location, results, Confirm.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View, ActivityIndicator } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Footer } from '../components/Screen';
import { Button, Radio, IconButton } from '../components/ui';
import { MapPicker } from '../components/MapPicker';
import { useApi } from '../hooks/useApi';
import { usePlaceSearch } from '../hooks/usePlaceSearch';
import { askPermission, currentPosition, locate, sendConsent } from '../lib/location';
import { useLocation } from '../store/location';
import { nextRoute } from '../lib/flow';
import { haptic } from '../lib/haptics';
import { errMsg } from '../api/client';
import { toast } from '../components/Toast';
import { colors, font, radius, shadow } from '../theme';

export default function SelectLocation() {
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const saved = useLocation((s) => s.place);
  const { data: cfg } = useApi('/app-config');
  const center = cfg?.maps?.defaultCenter;
  const mapsOn = cfg?.maps?.enabled !== false;
  const [pos, setPos] = useState(() => ({
    lat: Number(params.lat) || saved?.lat || center?.lat || 28.7041,
    lng: Number(params.lng) || saved?.lng || center?.lng || 77.1025,
  }));
  const [result, setResult] = useState(null); // /maps/locate response for the pin
  const [resolving, setResolving] = useState(false);
  const [mode, setMode] = useState('pin'); // 'current' | 'pin'
  const [q, setQ] = useState('');
  const search = usePlaceSearch(q, pos);
  const seq = useRef(0);

  // Reverse-geocode the pin (latest request wins)
  const resolve = useCallback(async (lat, lng) => {
    const id = ++seq.current;
    setResolving(true);
    try {
      const r = await locate(lat, lng);
      if (id === seq.current) setResult(r);
    } catch (e) { if (id === seq.current) toast(errMsg(e), 'error'); } finally { if (id === seq.current) setResolving(false); }
  }, []);
  useEffect(() => { resolve(pos.lat, pos.lng); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const useCurrent = async () => {
    haptic.tap();
    const p = await askPermission();
    if (!p.granted) { sendConsent(p.canAskAgain ? 'denied' : 'blocked', 'select_location'); return Alert.alert('Location is off', 'Allow location access in Settings, or search for your area.'); }
    setMode('current');
    try {
      const c = await currentPosition();
      setPos(c); resolve(c.lat, c.lng);
      sendConsent('granted', 'select_location', { precise: p.precise, lat: c.lat, lng: c.lng });
    } catch { toast('Could not get your location', 'error'); }
  };

  const pick = async (s) => {
    Keyboard.dismiss(); haptic.tap(); setQ('');
    try {
      const d = await search.details(s.placeId);
      if (Number.isFinite(d.lat)) { setMode('pin'); setPos({ lat: d.lat, lng: d.lng }); resolve(d.lat, d.lng); }
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  const confirm = () => {
    if (!result) return;
    const save = () => {
      useLocation.getState().setFromLocate(result);
      haptic.success();
      if (params.from === 'home') router.back(); else router.replace(nextRoute());
    };
    if (!result.serviceable) {
      haptic.warn();
      return Alert.alert('Not delivering here yet', 'We don’t deliver to this location yet. You can still browse products.', [{ text: 'Change', style: 'cancel' }, { text: 'Browse anyway', onPress: save }]);
    }
    save();
  };

  const addr = result?.address;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <View style={[styles.head, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headRow}>
          {(router.canGoBack() && params.from === 'home') ? <IconButton name="arrow-back" color="#fff" bg="rgba(255,255,255,0.18)" onPress={() => router.back()} /> : null}
          <Text style={[font.h2, { color: '#fff', flex: 1 }]}>Select Location</Text>
        </View>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextField value={q} onChangeText={setQ} />
          {search.loading ? <ActivityIndicator size="small" color={colors.primary} /> : q ? <Pressable onPress={() => setQ('')} hitSlop={8}><Ionicons name="close-circle" size={18} color={colors.faint} /></Pressable> : null}
        </View>
      </View>

      {q.trim().length >= 2 ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}>
          {search.results.map((s) => (
            <Pressable key={s.placeId} onPress={() => pick(s)} style={styles.result}>
              <Ionicons name="location-outline" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}><Text style={font.label} numberOfLines={1}>{s.main}</Text><Text style={font.small} numberOfLines={1}>{s.secondary}</Text></View>
            </Pressable>
          ))}
          {!search.loading && !search.results.length && <Text style={[font.small, { textAlign: 'center', marginTop: 24 }]}>No places found</Text>}
        </ScrollView>
      ) : (
        <>
          {mapsOn ? <MapPicker lat={pos.lat} lng={pos.lng} style={{ flex: 1 }} onChange={(lat, lng) => { setMode('pin'); setPos({ lat, lng }); resolve(lat, lng); }} /> : <View style={{ flex: 1 }} />}
          <Footer>
            <Pressable onPress={useCurrent} style={styles.opt}>
              <Radio on={mode === 'current'} />
              <Ionicons name="navigate" size={18} color={colors.primary} />
              <Text style={[font.label, { flex: 1 }]}>Use my current location</Text>
            </Pressable>
            <View style={styles.selected}>
              <Ionicons name="location" size={22} color={colors.primary} />
              <View style={{ flex: 1 }}>
                {resolving ? <Text style={font.small}>Finding address…</Text> : (
                  <>
                    <Text style={font.h3} numberOfLines={1}>{addr?.area || addr?.city || 'Selected location'}</Text>
                    <Text style={font.small} numberOfLines={2}>{addr?.address || 'Move the map to set your delivery point'}</Text>
                    {result && <Text style={[styles.tag, { color: result.serviceable ? colors.primary : colors.red }]}>{result.serviceable ? `✓ Delivering here${result.store?.name ? ` · ${result.store.name}` : ''}` : 'Not serviceable yet'}</Text>}
                  </>
                )}
              </View>
            </View>
            <Button title="Confirm Location" onPress={confirm} disabled={!result || resolving} />
          </Footer>
        </>
      )}
    </View>
  );
}

// Small inner input kept separate so typing doesn't re-render the map
function TextField(props) {
  return <TextInput {...props} placeholder="Search area, street or pincode" placeholderTextColor={colors.faint} style={styles.input} autoCorrect={false} returnKeyType="search" />;
}

const styles = StyleSheet.create({
  head: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, zIndex: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: radius.pill, paddingHorizontal: 16, height: 48 },
  input: { flex: 1, fontSize: 15, color: colors.text },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, padding: 14, borderRadius: radius.md, marginBottom: 8, ...shadow(1) },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  selected: { flexDirection: 'row', gap: 10, backgroundColor: colors.soft, borderRadius: radius.md, padding: 12, marginVertical: 12 },
  tag: { fontSize: 12, fontWeight: '700', marginTop: 4 },
});
