// Notifications list with relative times, swipe-free delete button and "mark all read".
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSWRConfig } from 'swr';
import { Screen, Header } from '../components/Screen';
import { EmptyState, Skeleton } from '../components/ui';
import { usePaged } from '../hooks/useApi';
import { post, del, errMsg } from '../api/client';
import { ago } from '../lib/format';
import { haptic } from '../lib/haptics';
import { openLink, linkFor } from '../lib/links';
import { toast } from '../components/Toast';
import { colors, font, radius, shadow } from '../theme';

const ICON = (t = '') => (t.includes('cart') ? 'cart' : t.includes('order') ? 'receipt' : t.includes('offer') || t.includes('promo') ? 'pricetag' : t.includes('refund') ? 'return-down-back' : t.includes('support') ? 'chatbubbles' : 'notifications');

export default function Notifications() {
  const list = usePaged('/notifications', {}, 20);
  const { mutate } = useSWRConfig();
  // Opening the screen marks everything read (badge on Home clears on return)
  useEffect(() => {
    post('/notifications/read-all').then(() => mutate((k) => Array.isArray(k) && k[0] === '/notifications')).catch(() => {});
  }, [mutate]);

  const remove = async (n) => {
    haptic.light();
    list.mutate((pages) => pages?.map((p) => ({ ...p, data: p.data.filter((x) => x._id !== n._id) })), { revalidate: false });
    try { await del(`/notifications/${n._id}`); } catch (e) { toast(errMsg(e), 'error'); list.refresh(); }
  };

  return (
    <Screen>
      <Header title="Notifications" />
      <FlashList
        data={list.items} keyExtractor={(n) => n._id} contentContainerStyle={{ padding: 16 }}
        onEndReached={list.loadMore}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.primary} colors={[colors.primary]} />}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={colors.primary} /> : null}
        ListEmptyComponent={list.isLoading ? <View style={{ gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={72} radius={14} />)}</View> : <EmptyState icon="notifications-off-outline" title="No notifications" text="Order updates and offers will appear here." />}
        renderItem={({ item: n }) => (
          <Pressable onPress={() => { const to = linkFor(n); if (to !== '/notifications') openLink(to); }} style={[styles.item, !n.readAt && styles.unread]}>
            <View style={styles.icon}><Ionicons name={ICON(n.type)} size={20} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={font.label}>{n.title}</Text>
              {n.body ? <Text style={[font.small, { marginTop: 2 }]} numberOfLines={3}>{n.body}</Text> : null}
              {n.image ? <Image source={n.image} style={styles.img} contentFit="cover" transition={150} /> : null}
              <Text style={[font.small, { marginTop: 4, color: colors.faint }]}>{ago(n.createdAt)}</Text>
            </View>
            <Pressable hitSlop={10} onPress={() => remove(n)} accessibilityLabel="Delete notification"><Ionicons name="trash-outline" size={18} color={colors.faint} /></Pressable>
          </Pressable>
        )}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginBottom: 10, ...shadow(1) },
  unread: { borderLeftWidth: 3, borderLeftColor: colors.primary },
  img: { width: '100%', aspectRatio: 2, borderRadius: radius.sm, marginTop: 8, backgroundColor: colors.soft },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
