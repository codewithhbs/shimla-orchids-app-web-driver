// Generic product list: "Popular Products" / banner targets. Row layout with steppers (design).
import { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Header } from '../components/Screen';
import { IconButton } from '../components/ui';
import { ProductGrid } from '../components/ProductGrid';
import { CartBar } from '../components/CartBar';
import { usePaged } from '../hooks/useApi';
import { useLocation, storeParams } from '../store/location';

export default function Products() {
  const { title, q, offers } = useLocalSearchParams();
  const [rows, setRows] = useState(true);
  const storeId = useLocation((s) => s.storeId);
  const params = useMemo(() => ({ ...storeParams(), ...(q && { q }), ...(offers && { offers: 1 }) }), [q, offers, storeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = usePaged('/products', params);
  return (
    <Screen>
      <Header title={title || (offers ? 'Offers' : 'Popular Products')} right={<IconButton name={rows ? 'grid-outline' : 'list-outline'} onPress={() => setRows((r) => !r)} label="Toggle layout" />} />
      <ProductGrid list={list} rows={rows} header={null} />
      <CartBar />
    </Screen>
  );
}
