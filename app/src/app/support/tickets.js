// Support conversations (tickets).
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header, Footer } from '../../components/Screen';
import { Button, Card, Row, EmptyState, Skeleton } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { ago } from '../../lib/format';
import { colors, font, radius } from '../../theme';

const TONE = { open: colors.blue, in_progress: '#B7791F', closed: colors.muted };

export default function Tickets() {
  const { data, isLoading, refresh, refreshing } = useApi('/tickets');
  return (
    <Screen>
      <Header title="Live Chat" />
      <FlatList data={data || []} keyExtractor={(t) => t._id} contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}
        ListEmptyComponent={isLoading ? <Skeleton height={80} radius={16} /> : <EmptyState icon="chatbubbles-outline" title="No conversations yet" text="Start a chat and our team will reply here." />}
        renderItem={({ item: t }) => (
          <Card onPress={() => router.push(`/support/${t._id}`)} style={{ marginBottom: 10 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={[font.label, { flex: 1 }]} numberOfLines={1}>{t.subject}</Text>
              <View style={[styles.pill, { backgroundColor: `${TONE[t.status]}18` }]}><Text style={[styles.pillText, { color: TONE[t.status] }]}>{t.status.replace('_', ' ')}</Text></View>
            </Row>
            <Row style={{ marginTop: 6 }} gap={6}>
              <Ionicons name="chatbubble-outline" size={13} color={colors.muted} />
              <Text style={[font.small, { flex: 1 }]} numberOfLines={1}>{t.messages?.at(-1)?.text}</Text>
              <Text style={font.small}>{ago(t.updatedAt)}</Text>
            </Row>
          </Card>
        )} />
      <Footer><Button title="New Conversation" icon="add" onPress={() => router.push('/support/new')} /></Footer>
    </Screen>
  );
}
const styles = StyleSheet.create({
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  pillText: { fontSize: 10, fontWeight: '800', textTransform: 'capitalize' },
});
