import { memo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api/client';
import { colors } from '../theme';

export const Avatar = memo(({ uri, name, size = 64, loading }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
    {uri ? <Image source={uri} style={{ width: size, height: size }} contentFit="cover" transition={200} />
      : <Text style={{ fontSize: size * 0.38, fontWeight: '800', color: colors.primary }}>{(name || 'U').trim().charAt(0).toUpperCase()}</Text>}
    {loading && <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>}
  </View>
));

// Pick/crop a square photo and upload it (backend resizes to 400×400 webp). Returns the updated user.
export async function pickAndUploadAvatar(source) {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true }; // library uses the system picker on iOS 14+/Android 13+ (no permission needed)
  if (!perm.granted) throw new Error('Camera permission denied');
  const opts = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled) return null;
  const a = res.assets[0];
  const form = new FormData();
  form.append('file', { uri: a.uri, name: a.fileName || 'avatar.jpg', type: a.mimeType || 'image/jpeg' });
  const r = await api.post('/me/avatar', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 });
  return r.data?.data;
}
