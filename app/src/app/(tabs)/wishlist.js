// My Wishlist: category tabs + grid. Product data comes from /products?ids= (prices for current store).
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Header } from '../../components/Screen';
import { Chip, EmptyState } from '../../components/ui';
import { ProductGrid } from '../../components/ProductGrid';
import { useApi } from '../../hooks/useApi';
import { useWishlist } from '../../store/wishlist';
import { useLocation, storeParams } from '../../store/location';

export default function Wishlist() {
  const ids = useWishlist((s) => s.ids);
  const storeId = useLocation((s) => s.storeId);
  const [tab, setTab] = useState('all');
  const key = ids.length ? ['/products', { ...storeParams(), ids: [...ids].sort().join(','), limit: 100 }] : null;
  const r = useApi(key?.[0], key?.[1]);
  void storeId;
  // Keep the order the user added them and hide products just un-hearted (optimistic)
  const products = useMemo(() => ids.map((id) => (r.data || []).find((p) => p._id === id)).filter(Boolean), [ids, r.data]);
  const { data: tree } = useApi('/categories');
  const cats = useMemo(() => {
    const names = new Map();
    const walk = (list) => (list || []).forEach((c) => { names.set(c._id, c.name); walk(c.children); });
    walk(tree);
    const m = new Map();
    products.forEach((p) => { const id = String(p.category?._id || p.category); if (names.has(id)) m.set(id, names.get(id)); });
    return [...m.entries()];
  }, [products, tree]);
  const shown = tab === 'all' ? products : products.filter((p) => String(p.category?._id || p.category) === tab);
  const list = { items: shown, isLoading: r.isLoading, error: r.error, refresh: r.refresh, refreshing: r.refreshing, loadMore: () => {} };

  return (
    <Screen>
      <Header title="My Wishlist" back={false} />
      {!ids.length ? (
        <EmptyState icon="heart-outline" title="Your wishlist is empty" text="Tap the heart on any product to save it here." action="Browse products" onAction={() => router.push('/products')} />
      ) : (
        <ProductGrid list={list} header={cats.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 6, paddingBottom: 10 }}>
            <Chip label="All" active={tab === 'all'} onPress={() => setTab('all')} />
            {cats.map(([id, name]) => <Chip key={id} label={name} active={tab === id} onPress={() => setTab(id)} />)}
          </ScrollView>
        ) : <View />} />
      )}
    </Screen>
  );
}
