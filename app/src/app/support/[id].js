// Ticket thread (chat-style). Polls every 10 s while open so agent replies show up.
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header } from '../../components/Screen';
import { Loader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../store/auth';
import { post, errMsg } from '../../api/client';
import { timeOnly } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font, radius } from '../../theme';

export default function Ticket() {
  const { id } = useLocalSearchParams();
  const me = useAuth((s) => s.user?._id);
  const insets = useSafeAreaInsets();
  const { data, mutate } = useApi(`/tickets/${id}`, undefined, { refreshInterval: 10000 });
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const list = useRef(null);
  const closed = data?.status === 'closed';

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setSending(true); setText('');
    try { const updated = await post(`/tickets/${id}/reply`, { text: t }); haptic.light(); mutate({ data: updated }, { revalidate: false }); }
    catch (e) { setText(t); toast(errMsg(e), 'error'); } finally { setSending(false); }
  };

  if (!data) return <Screen><Header title="Support" /><Loader /></Screen>;
  const msgs = [...(data.messages || [])].reverse(); // inverted list → newest at the bottom, keyboard-friendly
  return (
    <Screen>
      <Header title={data.subject} subtitle={data.status.replace('_', ' ')} />
      <FlatList ref={list} inverted data={msgs} keyExtractor={(m, i) => m._id || String(i)} contentContainerStyle={{ padding: 16 }}
        renderItem={({ item: m }) => {
          const mine = String(m.sender) === String(me);
          return (
            <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={[font.body, mine && { color: '#fff' }]}>{m.text}</Text>
              <Text style={[styles.time, mine && { color: '#DDEBD9' }]}>{timeOnly(m.at)}</Text>
            </View>
          );
        }} />
      {/* Sticks the composer to the keyboard on both platforms (iOS & Android with edge-to-edge) */}
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        {closed ? <Text style={[font.small, styles.closed, { paddingBottom: insets.bottom + 12 }]}>This conversation is closed. Start a new one from Support.</Text> : (
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <TextInput value={text} onChangeText={setText} placeholder="Type a message" placeholderTextColor={colors.faint} multiline maxLength={2000} style={styles.input} />
            <Pressable onPress={send} disabled={sending || !text.trim()} style={[styles.send, (!text.trim() || sending) && { opacity: 0.5 }]}><Ionicons name="send" size={18} color="#fff" /></Pressable>
          </View>
        )}
      </KeyboardStickyView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  bubble: { maxWidth: '80%', padding: 12, borderRadius: radius.lg, marginBottom: 8 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  time: { fontSize: 10, color: colors.faint, marginTop: 4, alignSelf: 'flex-end' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 12, paddingTop: 10, backgroundColor: colors.card },
  input: { flex: 1, maxHeight: 110, minHeight: 44, backgroundColor: colors.soft, borderRadius: 22, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15, color: colors.text },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  closed: { textAlign: 'center', paddingTop: 12, backgroundColor: colors.card },
});
