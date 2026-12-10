// Infinite 2-column product grid (category, popular products, offers, search results).
import { RefreshControl, View, ActivityIndicator } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { ProductCard, ProductRow } from './ProductCard';
import { EmptyState, ErrorState, Skeleton } from './ui';
import { errMsg } from '../api/client';
import { colors } from '../theme';

export function ProductGrid({ list, header, rows, empty, bottomPad = 100 }) {
  if (list.error && !list.items.length) return <ErrorState message={errMsg(list.error)} onRetry={list.refresh} />;
  return (
    <FlashList
      data={list.items}
      numColumns={rows ? 1 : 2}
      key={rows ? 'rows' : 'grid'}
      keyExtractor={(p) => p._id}
      renderItem={({ item }) => (rows ? <ProductRow product={item} /> : <ProductCard product={item} />)}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingHorizontal: rows ? 0 : 10, paddingBottom: bottomPad }}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={colors.primary} style={{ margin: 16 }} /> : null}
      ListEmptyComponent={list.isLoading
        ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 6 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} width="47%" height={220} radius={18} />)}</View>
        : (empty || <EmptyState icon="basket-outline" title="No products found" text="Try another category or search term." />)}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.primary} colors={[colors.primary]} />}
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    />
  );
}
