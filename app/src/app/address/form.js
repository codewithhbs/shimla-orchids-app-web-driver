// Add / edit address: draggable map pin auto-fills area, city & pincode; then contact fields.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Ionicons } from '@expo/vector-icons';
import { useSWRConfig } from 'swr';
import { Screen, Header, Footer } from '../../components/Screen';
import { Button, Input, Chip, Row } from '../../components/ui';
import { MapPicker } from '../../components/MapPicker';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../store/auth';
import { useLocation } from '../../store/location';
import { useCheckout } from '../../store/checkout';
import { askPermission, currentPosition, locate } from '../../lib/location';
import { post, patch, errMsg } from '../../api/client';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font, radius } from '../../theme';

const LABELS = ['Home', 'Work', 'Other'];

export default function AddressForm() {
  const { id } = useLocalSearchParams();
  const { data: list } = useApi('/addresses');
  const editing = id ? list?.find((a) => a._id === id) : null;
  const user = useAuth((s) => s.user);
  const place = useLocation((s) => s.place);
  const { data: cfg } = useApi('/app-config');
  const { mutate } = useSWRConfig();
  const start = editing?.location?.coordinates ? { lat: editing.location.coordinates[1], lng: editing.location.coordinates[0] } : { lat: place?.lat || 28.7041, lng: place?.lng || 77.1025 };
  const [pos, setPos] = useState(start);
  const [f, setF] = useState(() => ({
    label: editing?.label || 'Home', name: editing?.name || user?.name || '', mobile: editing?.mobile || user?.mobile || '',
    line1: editing?.line1 || '', landmark: editing?.landmark || '', city: editing?.city || place?.city || '', state: editing?.state || place?.state || '',
    pincode: editing?.pincode || place?.pincode || '', isDefault: editing?.isDefault ?? !list?.length,
  }));
  const [area, setArea] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  const fill = async (lat, lng) => {
    setPos({ lat, lng });
    const id2 = ++seq.current;
    try {
      const r = await locate(lat, lng);
      if (id2 !== seq.current) return;
      setArea(r);
      const a = r.address || {};
      // Only overwrite location fields; never what the user typed for flat/house
      setF((s) => ({ ...s, city: a.city || s.city, state: a.state || s.state, pincode: a.pincode || s.pincode, landmark: s.landmark || a.area || '' }));
    } catch { /* keep manual entry */ }
  };
  useEffect(() => { if (!editing) fill(start.lat, start.lng); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const here = async () => {
    const p = await askPermission();
    if (!p.granted) return toast('Location permission is off', 'error');
    try { const c = await currentPosition(); fill(c.lat, c.lng); } catch { toast('Could not get your location', 'error'); }
  };

  const save = async () => {
    const e = {};
    if (f.name.trim().length < 2) e.name = 'Required';
    if (!/^[6-9]\d{9}$/.test(f.mobile)) e.mobile = 'Valid 10-digit number';
    if (f.line1.trim().length < 3) e.line1 = 'Enter flat / house / building';
    if (!f.city.trim()) e.city = 'Required';
    if (!/^\d{6}$/.test(f.pincode)) e.pincode = '6-digit pincode';
    setErrors(e);
    if (Object.keys(e).length) return haptic.error();
    setBusy(true);
    try {
      const body = { ...f, name: f.name.trim(), line1: f.line1.trim(), landmark: f.landmark.trim() || undefined, state: f.state || 'NA', lat: pos.lat, lng: pos.lng };
      const saved = editing ? await patch(`/addresses/${editing._id}`, body) : await post('/addresses', body);
      await mutate('/addresses');
      if (saved?._id) useCheckout.getState().set({ address: saved });
      haptic.success();
      toast('Address saved', 'success');
      router.back();
    } catch (err) { toast(errMsg(err), 'error'); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Header title={editing ? 'Edit Address' : 'Add New Address'} />
      <KeyboardAwareScrollView bottomOffset={110} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}>
        {cfg?.maps?.enabled !== false && (
          <View style={{ marginHorizontal: 16 }}>
            <MapPicker lat={pos.lat} lng={pos.lng} onChange={fill} style={styles.map} />
            <Pressable onPress={here} style={styles.locBtn}><Ionicons name="locate" size={16} color={colors.primary} /><Text style={styles.locText}>Use current location</Text></Pressable>
            {area && <Text style={[styles.tag, { color: area.serviceable ? colors.primary : colors.red }]}>{area.serviceable ? '✓ We deliver here' : 'We don’t deliver here yet'}</Text>}
          </View>
        )}
        <View style={{ padding: 16, gap: 14 }}>
          <Row>{LABELS.map((l) => <Chip key={l} label={l} icon={l === 'Home' ? 'home-outline' : l === 'Work' ? 'briefcase-outline' : 'location-outline'} active={f.label === l} onPress={() => set('label')(l)} />)}</Row>
          <Input label="Full Name" value={f.name} onChangeText={set('name')} error={errors.name} textContentType="name" />
          <Input label="Phone Number" value={f.mobile} onChangeText={(t) => set('mobile')(t.replace(/\D/g, '').slice(0, 10))} error={errors.mobile} keyboardType="number-pad" left={<Text style={font.label}>+91</Text>} />
          <Input label="Flat / House No. / Building" value={f.line1} onChangeText={set('line1')} error={errors.line1} />
          <Input label="Area / Locality / Landmark" value={f.landmark} onChangeText={set('landmark')} />
          <Row gap={12}>
            <Input label="City" value={f.city} onChangeText={set('city')} error={errors.city} style={{ flex: 1 }} />
            <Input label="Pincode" value={f.pincode} onChangeText={(t) => set('pincode')(t.replace(/\D/g, '').slice(0, 6))} error={errors.pincode} keyboardType="number-pad" style={{ flex: 1 }} />
          </Row>
          <Pressable onPress={() => set('isDefault')(!f.isDefault)} style={styles.check}>
            <Ionicons name={f.isDefault ? 'checkbox' : 'square-outline'} size={22} color={colors.primary} />
            <Text style={font.body}>Make this my default address</Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
      <Footer><Button title="Save Address" onPress={save} loading={busy} /></Footer>
    </Screen>
  );
}
const styles = StyleSheet.create({
  map: { height: 220, borderRadius: radius.lg },
  locBtn: { position: 'absolute', right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  locText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  tag: { fontSize: 12, fontWeight: '700', marginTop: 8 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
