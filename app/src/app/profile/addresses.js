// Saved Addresses with edit/delete and add (map-based form).
import { Alert, ScrollView, View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Header, Footer } from '../../components/Screen';
import { Button, Skeleton, EmptyState, ErrorState, Row } from '../../components/ui';
import { AddressCard } from '../../components/AddressCard';
import { useApi } from '../../hooks/useApi';
import { del, patch, errMsg } from '../../api/client';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors } from '../../theme';

export default function Addresses() {
  const { data, error, isLoading, refresh, mutate } = useApi('/addresses');
  const remove = (a) => Alert.alert('Delete address?', `${a.label} – ${a.line1}`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => {
      // Optimistic removal, restored on failure
      mutate((cur) => cur && { ...cur, data: cur.data.filter((x) => x._id !== a._id) }, { revalidate: false });
      haptic.medium();
      try { await del(`/addresses/${a._id}`); } catch (e) { toast(errMsg(e), 'error'); }
      refresh();
    } },
  ]);
  const makeDefault = async (a) => { try { await patch(`/addresses/${a._id}`, { isDefault: true }); haptic.success(); refresh(); } catch (e) { toast(errMsg(e), 'error'); } };

  return (
    <Screen>
      <Header title="Saved Addresses" />
      {error && !data ? <ErrorState message={errMsg(error)} onRetry={refresh} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, flexGrow: 1 }}>
          {isLoading ? [0, 1].map((i) => <Skeleton key={i} height={100} radius={18} style={{ marginBottom: 12 }} />)
            : !data?.length ? <EmptyState icon="location-outline" title="No saved addresses" text="Add an address for faster checkout." />
              : data.map((a) => (
                <AddressCard key={a._id} a={a} onPress={a.isDefault ? undefined : () => makeDefault(a)} right={(
                  <Row gap={14} style={{ alignSelf: 'flex-start' }}>
                    <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/address/form', params: { id: a._id } })}><Ionicons name="create-outline" size={20} color={colors.primary} /></Pressable>
                    <Pressable hitSlop={10} onPress={() => remove(a)}><Ionicons name="trash-outline" size={20} color={colors.red} /></Pressable>
                  </Row>
                )} />
              ))}
          <View style={{ height: 20 }} />
        </ScrollView>
      )}
      <Footer><Button title="Add New Address" icon="add" onPress={() => router.push('/address/form')} /></Footer>
    </Screen>
  );
}
