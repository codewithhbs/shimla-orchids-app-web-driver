// All Categories grid.
import { memo } from 'react';
import { StyleSheet, Text, View, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header } from '../../components/Screen';
import { Touch, Skeleton, ErrorState, EmptyState, IconButton } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { errMsg } from '../../api/client';
import { colors, radius, shadow } from '../../theme';

const Tile = memo(({ c }) => (
  <Touch onPress={() => router.push({ pathname: '/category/[id]', params: { id: c._id, name: c.name } })} style={styles.tile}>
    <View style={styles.img}>{c.image ? <Image source={c.image} style={{ width: '78%', height: '78%' }} contentFit="contain" transition={150} /> : <Ionicons name="leaf" size={34} color={colors.primary} />}</View>
    <Text style={styles.name} numberOfLines={2}>{c.name}</Text>
    {c.children?.length ? <Text style={styles.sub}>{c.children.length} types</Text> : null}
  </Touch>
));

export default function Categories() {
  const { data, error, isLoading, refresh, refreshing } = useApi('/categories');
  return (
    <Screen>
      <Header title="All Categories" back={false} right={<IconButton name="search" onPress={() => router.push('/search')} />} />
      {error && !data ? <ErrorState message={errMsg(error)} onRetry={refresh} /> : isLoading ? (
        <View style={styles.skel}>{Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} width="30%" height={130} radius={18} />)}</View>
      ) : (
        <FlashList data={data || []} numColumns={3} keyExtractor={(c) => c._id} renderItem={({ item }) => <Tile c={item} />}
          contentContainerStyle={{ padding: 10, paddingBottom: 40 }}
          ListEmptyComponent={<EmptyState title="No categories yet" />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />} />
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  tile: { flex: 1, margin: 6, backgroundColor: colors.card, borderRadius: radius.lg, padding: 10, alignItems: 'center', ...shadow(1) },
  img: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: '#F4F7EF', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  name: { fontSize: 13, fontWeight: '700', color: colors.text, textAlign: 'center' },
  sub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  skel: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 16 },
});
