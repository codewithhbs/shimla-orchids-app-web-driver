
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Button, Card, Row } from './ui';
import { rupees, dateTime, STATUS_LABEL } from '../lib/format';
import { colors, font, radius } from '../theme';

export const statusColor = (o) =>
  ['cancelled', 'payment_failed'].includes(o.status)
    ? colors.red
    : ['delivered', 'completed'].includes(o.status)
      ? colors.primary
      : o.status === 'pending_payment'
        ? '#B7791F'
        : colors.blue;

const getStatusMeta = (o) => {
  if (o.paymentStatus === 'refunded') {
    return { label: 'Refunded', color: '#16834A', bg: '#E9F8EF' };
  }

  if (o.paymentStatus === 'refund_initiated') {
    return { label: 'Refund initiated', color: '#B7791F', bg: '#FFF6E5' };
  }

  const color = statusColor(o);

  return {
    label: STATUS_LABEL[o.status] || o.status,
    color,
    bg: `${color}14`,
  };
};

export const OrderCard = memo(({ o, onReorder }) => {
  const status = getStatusMeta(o);

  const isCompleted = ['delivered', 'completed'].includes(o.status);
  const isCancelled = ['cancelled', 'payment_failed'].includes(o.status);

  const itemCount = o.items.length;

  return (
    <Card
      style={styles.card}
      onPress={() => router.push(`/order/${o._id}`)}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.orderInfo}>
          <Text style={styles.orderNumber}>Order #{o.number}</Text>
          <Text style={styles.date}>{dateTime(o.createdAt)}</Text>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: status.color }]} />
          <Text style={[styles.statusText, { color: status.color }]}>
            {status.label}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Product Preview */}
      <View style={styles.productsSection}>
        <View style={styles.productImages}>
          {o.items.slice(0, 4).map((item, index) => (
            <View key={index} style={styles.imageBox}>
              <Image
                source={item.image}
                style={styles.thumb}
                contentFit="contain"
                transition={200}
              />
            </View>
          ))}

          {itemCount > 4 && (
            <View style={[styles.imageBox, styles.more]}>
              <Text style={styles.moreText}>+{itemCount - 4}</Text>
            </View>
          )}
        </View>

        <View style={styles.totalSection}>
          <Text style={styles.itemCount}>
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </Text>
          <Text style={styles.totalAmount}>{rupees(o.total)}</Text>
        </View>
      </View>

      {/* Footer Actions */}
      <View style={styles.footer}>
        {isCompleted && onReorder ? (
          <Button
            small
            variant="outline"
            title="Reorder"
            icon="refresh"
            onPress={() => onReorder(o)}
            style={styles.secondaryButton}
          />
        ) : !isCancelled ? (
          <Button
            small
            variant="outline"
            title="Track Order"
            icon="navigate-outline"
            onPress={() => router.push(`/order/track/${o._id}`)}
            style={styles.secondaryButton}
          />
        ) : (
          <View style={styles.footerMessage}>
            <Text style={styles.footerMessageText}>
              {o.paymentStatus === 'refunded'
                ? 'Amount refunded'
                : 'Order closed'}
            </Text>
          </View>
        )}

        <Button
          small
          title="View Details"
          onPress={() => router.push(`/order/${o._id}`)}
          style={styles.primaryButton}
        />
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 14,
    padding: 0,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F0F0F0',
    overflow: 'hidden',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingTop: 16,
    paddingBottom: 13,
    gap: 8,
  },

  orderInfo: {
    flex: 1,
  },

  orderNumber: {
    fontSize: 15,
    fontWeight: '800',
    color: '#202820',
    letterSpacing: -0.3,
  },

  date: {
    fontSize: 11,
    color: '#888F88',
    marginTop: 5,
  },

  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 30,
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 4,
  },

  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },

  divider: {
    height: 1,
    backgroundColor: '#F1F2EF',
    marginHorizontal: 15,
  },

  productsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 16,
    gap: 8,
  },

  productImages: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  imageBox: {
    width: 47,
    height: 47,
    borderRadius: 11,
    backgroundColor: '#F7F8F5',
    borderWidth: 1,
    borderColor: '#F0F1ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },

  thumb: {
    width: 39,
    height: 39,
  },

  more: {
    backgroundColor: '#EAF4E9',
    borderColor: '#DDEBDD',
  },

  moreText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#28733C',
  },

  totalSection: {
    alignItems: 'flex-end',
  },

  itemCount: {
    fontSize: 11,
    color: '#929992',
    fontWeight: '500',
    marginBottom: 4,
  },

  totalAmount: {
    fontSize: 19,
    fontWeight: '900',
    color: '#202820',
    letterSpacing: -0.5,
  },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: '#FAFBF9',
    borderTopWidth: 1,
    borderTopColor: '#F0F1ED',
  },

  secondaryButton: {
    flex: 1,
    borderRadius: 10,
  },

  primaryButton: {
    flex: 1,
    borderRadius: 10,
  },

  footerMessage: {
    flex: 1,
  },

  footerMessageText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#929992',
  },
});
