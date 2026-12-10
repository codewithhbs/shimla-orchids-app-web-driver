// Help & FAQs: searchable accordion (managed in admin → CMS → FAQs).
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { Screen, Header } from '../../components/Screen';
import { Input, EmptyState, Skeleton, Button } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { stripHtml } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { colors, font, radius, shadow } from '../../theme';

export default function Faqs() {
  const { data, isLoading } = useApi('/faqs');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((f) => !s || f.question.toLowerCase().includes(s) || f.answer.toLowerCase().includes(s));
  }, [data, q]);
  return (
    <Screen>
      <Header title="Help & FAQs" />
      <FlatList
        data={items} keyExtractor={(f) => f._id} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled"
        ListHeaderComponent={<Input value={q} onChangeText={setQ} placeholder="Search for help" left={<Ionicons name="search" size={18} color={colors.muted} />} style={{ marginBottom: 14 }} />}
        ListEmptyComponent={isLoading ? <Skeleton height={60} radius={14} /> : <EmptyState icon="help-circle-outline" title="No matching questions" text="Can’t find it? Chat with our team." action="Contact Support" onAction={() => router.push('/support/new')} />}
        ListFooterComponent={items.length ? <Button title="Still need help? Chat with us" variant="soft" onPress={() => router.push('/support/new')} style={{ marginTop: 12 }} /> : null}
        renderItem={({ item: f }) => {
          const on = open === f._id;
          return (
            <Animated.View layout={LinearTransition.duration(200)} style={styles.item}>
              <Pressable onPress={() => { haptic.tap(); setOpen(on ? null : f._id); }} style={styles.q}>
                <Text style={[font.label, { flex: 1 }]}>{f.question}</Text>
                <Ionicons name={on ? 'remove-circle' : 'add-circle'} size={22} color={colors.primary} />
              </Pressable>
              {on && <Animated.Text entering={FadeIn.duration(200)} style={styles.a}>{stripHtml(f.answer)}</Animated.Text>}
            </Animated.View>
          );
        }}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  item: { backgroundColor: colors.card, borderRadius: radius.md, marginBottom: 10, overflow: 'hidden', ...shadow(1) },
  q: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  a: { ...font.body, color: colors.muted, lineHeight: 21, paddingHorizontal: 14, paddingBottom: 14 },
});
