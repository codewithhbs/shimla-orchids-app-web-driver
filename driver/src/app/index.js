// Entry redirect: login → permission setup (first time) → tabs.
import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useAuth } from '../store/auth';
import { mmkv } from '../lib/storage';
import { colors } from '../theme';

export default function Index() {
  const status = useAuth((s) => s.status);
  if (status === 'loading') return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (status !== 'authed') return <Redirect href="/login" />;
  if (!mmkv.getBoolean('setup.done')) return <Redirect href="/setup" />;
  return <Redirect href="/(tabs)" />;
}
