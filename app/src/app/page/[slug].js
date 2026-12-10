// CMS page (Privacy Policy, Terms, About…) rendered as text — no WebView needed.
import { ScrollView, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen, Header } from '../../components/Screen';
import { Skeleton, ErrorState } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { stripHtml } from '../../lib/format';
import { errMsg } from '../../api/client';
import { colors, font } from '../../theme';

export default function Page() {
  const { slug } = useLocalSearchParams();
  const { data, error, isLoading, refresh } = useApi(`/pages/${slug}`);
  return (
    <Screen>
      <Header title={data?.title || ''} />
      {error && !data ? <ErrorState message={error.response?.status === 404 ? 'This page is not available yet.' : errMsg(error)} onRetry={refresh} /> : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          {isLoading ? <Skeleton height={300} /> : <Text style={[font.body, { lineHeight: 22, color: colors.text }]} selectable>{stripHtml(data?.content)}</Text>}
        </ScrollView>
      )}
    </Screen>
  );
}
