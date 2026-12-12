// My Orders with tabs All / Delivered / Cancelled / Refunded.
import { useState } from 'react';
import { ScrollView, StyleSheet, View, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { Screen, Header } from '../../components/Screen';
import { Chip, EmptyState, ErrorState, Skeleton } from '../../components/ui';
import { OrderCard } from '../../components/OrderCard';
import { usePaged } from '../../hooks/useApi';
import { reorder } from '../../lib/reorder';
import { errMsg } from '../../api/client';
import { colors } from '../../theme';

const TABS = [
  ['all', 'All', {}],
  ['delivered', 'Delivered', { status: 'delivered,completed' }],
  ['cancelled', 'Cancelled', { status: 'cancelled,payment_failed' }],
  ['refunded', 'Refunded', { paymentStatus: 'refunded,refund_initiated,partially_refunded' }],
];

export default function Orders() {
  const [tab, setTab] = useState('all');
  const list = usePaged('/orders', TABS.find((t) => t[0] === tab)[2], 15);
  return (
    <Screen>
      <Header title="My orders" back={false} />
      <View style={styles.tabsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map(([k, l]) => (
            <Chip key={k} label={l} active={tab === k} onPress={() => setTab(k)} />
          ))}
        </ScrollView>
      </View>
      {list.error && !list.items.length ? (
        <ErrorState message={errMsg(list.error)} onRetry={list.refresh} />
      ) : (
        <FlashList
          data={list.items}
          keyExtractor={(o) => o._id}
          renderItem={({ item }) => <OrderCard o={item} onReorder={reorder} />}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 30 }}
          ListFooterComponent={list.loadingMore ? <ActivityIndicator color={colors.primary} style={{ margin: 16 }} /> : null}
          ListEmptyComponent={
            list.isLoading ? (
              <View style={styles.skeletons}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} height={150} radius={14} />
                ))}
              </View>
            ) : (
              <EmptyState
                icon="receipt-outline"
                title="No orders here"
                text="Your orders will show up here."
                action="Start shopping"
                onAction={() => router.navigate('/(tabs)')}
              />
            )
          }
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.primary} colors={[colors.primary]} />}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabsWrap: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.line },
  tabs: { gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  skeletons: { paddingHorizontal: 16, gap: 12 },
});