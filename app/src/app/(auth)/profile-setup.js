// Create Profile (new users) — also reused by "Edit Profile" via the `edit` param.
import { useState } from 'react';
import { StyleSheet, Text, View, Pressable, Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header, Footer } from '../../components/Screen';
import { Button, Input, Radio, Chip, Row } from '../../components/ui';
import { Avatar, pickAndUploadAvatar } from '../../components/Avatar';
import { useAuth } from '../../store/auth';
import { finishAuth } from '../../lib/flow';
import { errMsg } from '../../api/client';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font } from '../../theme';

const GENDERS = ['Male', 'Female', 'Other'];

export default function ProfileSetup() {
  const edit = Boolean(useLocalSearchParams().edit);
  const user = useAuth((s) => s.user);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [gender, setGender] = useState(user?.gender || '');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});

  const save = async () => {
    const e = {};
    if (name.trim().length < 2) e.name = 'Please enter your name';
    if (email && !/^\S+@\S+\.\S+$/.test(email)) e.email = 'Enter a valid email';
    setErrors(e);
    if (Object.keys(e).length) { haptic.error(); return; }
    setBusy(true);
    try {
      await useAuth.getState().updateProfile({ name: name.trim(), ...(email ? { email: email.trim() } : {}), ...(gender ? { gender } : {}) });
      haptic.success();
      if (edit) { toast('Profile updated', 'success'); router.back(); } else finishAuth();
    } catch (err) { toast(errMsg(err), 'error'); } finally { setBusy(false); }
  };

  const photo = () => Alert.alert('Profile photo', undefined, [
    { text: 'Take photo', onPress: () => upload('camera') },
    { text: 'Choose from gallery', onPress: () => upload('library') },
    { text: 'Cancel', style: 'cancel' },
  ]);
  const upload = async (source) => {
    setUploading(true);
    try { const u = await pickAndUploadAvatar(source); if (u) useAuth.getState().setUser(u); } catch (err) { toast(errMsg(err), 'error'); } finally { setUploading(false); }
  };

  return (
    <Screen edges={['top']}>
      <Header title={edit ? 'Edit Profile' : 'Create Profile'} back={edit} />
      <KeyboardAwareScrollView bottomOffset={100} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {!edit && <Text style={[font.body, { color: colors.muted, textAlign: 'center', marginBottom: 16 }]}>Tell us a little about yourself</Text>}
        <Pressable onPress={photo} style={{ alignSelf: 'center', marginBottom: 24 }}>
          <Avatar uri={user?.avatar} name={name} size={104} loading={uploading} />
          <View style={styles.cam}><Ionicons name="camera" size={16} color="#fff" /></View>
        </Pressable>
        <Input label="Full Name" value={name} onChangeText={setName} placeholder="Enter your name" error={errors.name} autoCapitalize="words" textContentType="name" />
        <Input label="Email (optional)" value={email} onChangeText={setEmail} placeholder="you@example.com" error={errors.email} keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" style={{ marginTop: 16 }} />
        {edit && <Input label="Mobile Number" value={`+91 ${user?.mobile || ''}`} editable={false} style={{ marginTop: 16 }} inputStyle={{ color: colors.muted }} />}
        <Text style={[font.label, { marginTop: 20, marginBottom: 10 }]}>Gender</Text>
        {edit ? GENDERS.map((g) => (
          <Pressable key={g} onPress={() => { haptic.tap(); setGender(g); }} style={styles.radioRow}><Radio on={gender === g} /><Text style={font.body}>{g}</Text></Pressable>
        )) : <Row>{GENDERS.map((g) => <Chip key={g} label={g} active={gender === g} onPress={() => setGender(g)} style={{ flex: 1, justifyContent: 'center' }} />)}</Row>}
      </KeyboardAwareScrollView>
      <Footer><Button title={edit ? 'Save Changes' : 'Continue'} onPress={save} loading={busy} /></Footer>
    </Screen>
  );
}
const styles = StyleSheet.create({
  cam: { position: 'absolute', right: 2, bottom: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.bg },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
});