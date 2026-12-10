// Profile: avatar, name, phone, wallet card (Add Money), quick actions, promo banner.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Touch, Row, IconButton } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { useAuth } from '../../store/auth';
import { useApi } from '../../hooks/useApi';
import { rupees } from '../../lib/format';
import { colors, font } from '../../theme';

const BORDER = StyleSheet.hairlineWidth * 2;

const ACTIONS = [
  ['receipt-outline', 'My orders', '/(tabs)/orders'],
  ['location-outline', 'Saved addresses', '/profile/addresses'],
  ['headset-outline', 'Support', '/support'],
  ['wallet-outline', 'My wallet', '/profile/wallet'],
  ['pricetags-outline', 'Offers & coupons', '/coupons?browse=1'],
  ['settings-outline', 'Settings', '/profile/settings'],
];

export default function Profile() {
  const user = useAuth((s) => s.user);
  const { data: wallet } = useApi('/wallet', { limit: 1 });
  const { data: orders } = useApi('/orders', { limit: 1, status: 'delivered,completed' });
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 16 }}>
          <Text style={font.h2}>My profile</Text>
          <IconButton name="create-outline" label="Edit profile" onPress={() => router.push('/profile-setup?edit=1')} />
        </Row>

        <Touch onPress={() => router.push('/profile-setup?edit=1')} accessibilityLabel="Edit profile" style={styles.head}>
          <Avatar uri={user?.avatar} name={user?.name} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{user?.name || 'Hello!'}</Text>
            <Text style={styles.phone}>+91 {user?.mobile}</Text>
            {/* "Gold Member": shown once the customer has completed an order */}
            {orders?.length ? (
              <View style={styles.member}>
                <Ionicons name="ribbon" size={12} color={colors.deep} />
                <Text style={styles.memberText}>Gold member</Text>
              </View>
            ) : null}
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Touch>

        <View style={styles.wallet}>
          <View style={{ flex: 1 }}>
            <Row gap={6}>
              <Ionicons name="wallet" size={16} color="#FFFFFF" />
              <Text style={styles.walletLabel}>Shimla Wallet</Text>
            </Row>
            <Text style={styles.walletAmount}>{wallet ? rupees(wallet.balance || 0) : '—'}</Text>
          </View>
          <Touch onPress={() => router.push('/profile/wallet?add=1')} hapticType="light" accessibilityLabel="Add money" style={styles.addMoney}>
            <Ionicons name="add" size={16} color={colors.primary} />
            <Text style={styles.addText}>Add money</Text>
          </Touch>
        </View>

        <Text style={styles.sectionTitle}>Quick actions</Text>
        <View style={styles.grid}>
          {ACTIONS.map(([icon, label, to]) => (
            <Touch key={label} onPress={() => router.push(to)} hapticType="tap" accessibilityLabel={label} style={styles.action}>
              <View style={styles.actionIcon}>
                <Ionicons name={icon} size={22} color={colors.primary} />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>{label}</Text>
            </Touch>
          ))}
        </View>

        <Touch onPress={() => router.push('/coupons?browse=1')} accessibilityLabel="View coupons" style={styles.promo}>
          <View style={{ flex: 1 }}>
            <Text style={styles.promoTitle}>Fresh deals inside 🍎</Text>
            <Text style={styles.promoSub}>Exclusive coupons on seasonal fruits</Text>
          </View>
          <View style={styles.promoBtn}>
            <Text style={styles.promoBtnText}>View ›</Text>
          </View>
        </Touch>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },

  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: BORDER,
    borderColor: colors.border,
  },
  name: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  phone: { fontSize: 12.5, fontWeight: '600', color: colors.muted, marginTop: 2 },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.primarySoft,
  },
  memberText: { fontSize: 11, fontWeight: '700', color: colors.deep },

  wallet: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.primary,
  },
  walletLabel: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  walletAmount: { fontSize: 28, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.6, marginTop: 4 },
  addMoney: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  addText: { fontSize: 13, fontWeight: '800', color: colors.primary },

  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2, marginTop: 22, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  action: {
    width: '45%',
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: BORDER,
    borderColor: colors.border,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
  },
  actionText: { fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' },

  promo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    borderWidth: BORDER,
    borderColor: colors.border,
  },
  promoTitle: { fontSize: 15, fontWeight: '800', color: colors.deep, letterSpacing: -0.2 },
  promoSub: { fontSize: 12, fontWeight: '600', color: colors.muted, marginTop: 2 },
  promoBtn: { height: 36, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.deep },
  promoBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});