// Category product list: banner, sub-category chips, 2-column grid.
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen, Header } from '../../components/Screen';
import { Chip, IconButton } from '../../components/ui';
import { ProductGrid } from '../../components/ProductGrid';
import { CartBar } from '../../components/CartBar';
import { useApi, usePaged } from '../../hooks/useApi';
import { useLocation, storeParams } from '../../store/location';
import { colors, radius } from '../../theme';

const findCat = (list, id) => {
  for (const c of list || []) {
    if (c._id === id) return c;
    const f = findCat(c.children, id);
    if (f) return f;
  }
  return null;
};

export default function CategoryScreen() {
  const { id, name } = useLocalSearchParams();
  const { data: cats } = useApi('/categories');
  const cat = useMemo(() => findCat(cats, id), [cats, id]);
  const [sub, setSub] = useState(null);
  const storeId = useLocation((s) => s.storeId);
  const params = useMemo(() => ({ ...storeParams(), category: sub || id }), [sub, id, storeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = usePaged('/products', params);

  const header = (
    <View style={{ paddingHorizontal: 6 }}>
      {cat?.image ? (
        <View style={styles.banner}>
          <Image source={cat.image} style={styles.bannerImg} contentFit="contain" />
          <LinearGradient colors={[colors.primary, 'rgba(31,90,46,0.4)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          <Text style={styles.bannerText}>Fresh {cat.name}{'\n'}<Text style={{ fontSize: 13, fontWeight: '600' }}>Hand-picked every morning</Text></Text>
        </View>
      ) : null}
      {cat?.children?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12, paddingHorizontal: 4 }}>
          <Chip label="All" active={!sub} onPress={() => setSub(null)} />
          {cat.children.map((c) => <Chip key={c._id} label={c.name} active={sub === c._id} onPress={() => setSub(c._id)} />)}
        </ScrollView>
      ) : <View style={{ height: 8 }} />}
    </View>
  );

  return (
    <Screen>
      <Header title={cat?.name || name || 'Products'} right={<IconButton name="search" onPress={() => router.push('/search')} />} />
      <ProductGrid list={list} header={header} />
      <CartBar />
    </Screen>
  );
}
const styles = StyleSheet.create({
  banner: { height: 120, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'center', marginHorizontal: 6, marginTop: 4 },
  bannerImg: { position: 'absolute', right: 0, width: '50%', height: '100%', zIndex: 1 },
  bannerText: { color: '#fff', fontSize: 20, fontWeight: '900', paddingHorizontal: 18, zIndex: 2 },
});
