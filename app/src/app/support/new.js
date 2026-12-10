// Start a support conversation (optionally about an order — "Need Help" on order details).
import { useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSWRConfig } from 'swr';
import { Screen, Header, Footer } from '../../components/Screen';
import { Button, Input, Chip, Row } from '../../components/ui';
import { post, errMsg } from '../../api/client';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { font } from '../../theme';

const TOPICS = ['Order issue', 'Payment / refund', 'Quality complaint', 'Delivery', 'Other'];

export default function NewTicket() {
  const { order, number } = useLocalSearchParams();
  const [topic, setTopic] = useState(order ? 'Order issue' : '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { mutate } = useSWRConfig();
  const send = async () => {
    setBusy(true);
    try {
      const t = await post('/tickets', { subject: `${topic || 'Help'}${number ? ` – #${number}` : ''}`, message: message.trim(), ...(order && { order }) });
      haptic.success(); mutate('/tickets');
      router.replace(`/support/${t._id}`);
    } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };
  return (
    <Screen>
      <Header title="Chat with Support" subtitle={number ? `About order #${number}` : undefined} />
      <KeyboardAwareScrollView bottomOffset={100} contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Text style={font.label}>What do you need help with?</Text>
        <Row style={{ flexWrap: 'wrap' }}>{TOPICS.map((t) => <Chip key={t} label={t} active={topic === t} onPress={() => setTopic(t)} />)}</Row>
        <Input label="Message" value={message} onChangeText={setMessage} placeholder="Describe the issue…" multiline maxLength={2000} inputStyle={{ minHeight: 120, textAlignVertical: 'top' }} />
      </KeyboardAwareScrollView>
      <Footer><Button title="Send" icon="send" onPress={send} loading={busy} disabled={!topic || message.trim().length < 3} /></Footer>
    </Screen>
  );
}
