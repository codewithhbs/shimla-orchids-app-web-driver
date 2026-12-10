// Rider notifications (assignments, cancellations, admin broadcasts). Opening marks all read.
import { useEffect } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useSWRConfig } from 'swr';
import { Screen, Header } from '../components/Screen';
import { EmptyState, ErrorState, Skeleton } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { post } from '../api/client';
import { ago } from '../lib/format';
import { openLink, linkFor } from '../lib/links';
import { colors, font, radius } from '../theme';

const ICON = { delivery_assigned: 'bicycle', delivery_cancelled: 'close-circle', delivery_removed: 'swap-horizontal', promo: 'megaphone' };

export default function Notifications() {
  const list = useApi('/notifications');
  const { mutate } = useSWRConfig();
  useEffect(() => { post('/notifications/read-all').then(() => mutate('/summary')).catch(() => {}); }, [mutate]);
  return (
    <Screen>
      <Header title="Notifications" />
      <FlashList
        data={list.data || []} keyExtractor={(n) => n._id} contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.primary} colors={[colors.primary]} />}
        ListEmptyComponent={list.isLoading ? <View style={{ gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={70} radius={14} />)}</View>
          : list.error ? <ErrorState message="Couldn't load" onRetry={list.refresh} />
            : <EmptyState icon="notifications-off-outline" title="No notifications" text="Order alerts and messages from your store appear here." />}
        renderItem={({ item: n }) => (
          <Pressable onPress={() => { const to = linkFor(n); if (to !== '/notifications') openLink(to); }} style={[styles.item, !n.readAt && styles.unread]}>
            <View style={styles.icon}><Ionicons name={ICON[n.type] || 'notifications'} size={20} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={font.label}>{n.title}</Text>
              {n.body ? <Text style={[font.small, { marginTop: 2 }]}>{n.body}</Text> : null}
              {n.image ? <Image source={n.image} style={styles.img} contentFit="cover" /> : null}
              <Text style={[font.small, { marginTop: 4, color: colors.faint }]}>{ago(n.createdAt)}</Text>
            </View>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  unread: { borderLeftWidth: 3, borderLeftColor: colors.primary },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  img: { width: '100%', aspectRatio: 2, borderRadius: radius.sm, marginTop: 8 },
});
