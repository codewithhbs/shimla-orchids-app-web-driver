// Past deliveries (delivered / failed / declined), paged.
import { ActivityIndicator, RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { Screen, Header } from '../../components/Screen';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui';
import { DeliveryCard } from '../../components/DeliveryCard';
import { usePaged } from '../../hooks/useApi';
import { colors } from '../../theme';

export default function History() {
  const list = usePaged('/deliveries', { type: 'history' }, 20);
  return (
    <Screen>
      <Header title="Delivery history" back={false} />
      <FlashList
        data={list.items} keyExtractor={(d) => d._id} contentContainerStyle={{ padding: 16 }}
        onEndReached={list.loadMore} onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.primary} colors={[colors.primary]} />}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={colors.primary} style={{ margin: 16 }} /> : null}
        ListEmptyComponent={list.isLoading ? <View style={{ gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={110} radius={14} />)}</View>
          : list.error ? <ErrorState message="Couldn't load history" onRetry={list.refresh} />
            : <EmptyState icon="time-outline" title="No deliveries yet" text="Completed orders will show up here." />}
        renderItem={({ item }) => <DeliveryCard d={item} onPress={() => router.push(`/delivery/${item._id}`)} />}
      />
    </Screen>
  );
}
