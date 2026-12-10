// My Cart: items with stepper/delete, Apply Coupon, bill details, Proceed to Checkout.
import { memo, useMemo } from "react";
import { StyleSheet, Text, View, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { Screen, Header, Footer } from "../components/Screen";
import {
  Button,
  QtyStepper,
  Row,
  BillRow,
  Divider,
  EmptyState,
  Touch,
} from "../components/ui";
import { useCart } from "../store/cart";
import { useCheckout } from "../store/checkout";
import { useAuth } from "../store/auth";
import { requireAuth } from "../lib/flow";
import { useLocation } from "../store/location";
import { useApi } from "../hooks/useApi";
import { useQuote } from "../hooks/useQuote";
import { rupees } from "../lib/format";
import { colors, font } from "../theme";

const BORDER = StyleSheet.hairlineWidth * 2;

const Line = memo(
  ({ l }) => {
    const setQty = useCart((s) => s.setQty);
    const off = l.mrp > l.price ? l.mrp - l.price : 0;
    return (
      <Animated.View
        exiting={FadeOut.duration(150)}
        layout={LinearTransition.springify().damping(18)}
      >
        <View style={[styles.line, !l.available && { opacity: 0.6 }]}>
          <View style={styles.img}>
            <Image
              source={l.image}
              style={styles.imgInner}
              contentFit="contain"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={2}>
              {l.name}
            </Text>
            {!!l.label && (
              <View style={styles.weight}>
                <Text style={styles.weightText}>{l.label}</Text>
              </View>
            )}
            {l.available ? (
              <View style={{ marginTop: 6 }}>
                <Row gap={6}>
                  <Text style={styles.price}>{rupees(l.price)}</Text>
                  {off > 0 && <Text style={styles.mrp}>{rupees(l.mrp)}</Text>}
                </Row>
                {off > 0 && (
                  <Text style={styles.offText}>{rupees(off)} OFF</Text>
                )}
              </View>
            ) : (
              <Text style={styles.oos}>Out of stock. Remove to continue</Text>
            )}
          </View>
          <View style={styles.actions}>
            <Touch
              hitSlop={10}
              onPress={() => setQty(l.variant, 0)}
              accessibilityLabel="Remove item"
              style={styles.iconBtn}
            >
              <Ionicons name="trash-outline" size={16} color={colors.red} />
            </Touch>
            {l.available && (
              <QtyStepper
                small
                value={l.quantity}
                onChange={(q) => setQty(l.variant, q)}
              />
            )}
          </View>
        </View>
      </Animated.View>
    );
  },
  (a, b) => a.l === b.l,
);

export default function Cart() {
  const lines = useCart((s) => s.lines);
  const subtotal = useCart((s) => s.subtotal);
  const coupon = useCheckout((s) => s.coupon);
  const chosen = useCheckout((s) => s.address);
  const minOrder = useLocation((s) => s.minOrder);
  const authed = useAuth((s) => s.status === "authed");
  const { data: addresses } = useApi(authed ? "/addresses" : null);
  const address =
    chosen || addresses?.find((a) => a.isDefault) || addresses?.[0];
  const { quote, loading } = useQuote(address?._id);
  const blocked = lines.some((l) => !l.available);
  const mrpTotal = useMemo(
    () =>
      lines.reduce(
        (s, l) => s + (l.available ? Math.max(l.mrp, l.price) * l.quantity : 0),
        0,
      ),
    [lines],
  );
  const total = quote?.total ?? subtotal;
  const min = quote?.minOrder ?? minOrder;

  if (!lines.length) {
    return (
      <Screen>
        <Header title="My cart" />
        <EmptyState
          icon="basket-outline"
          title="Your cart is empty"
          text="Add fresh fruits and vegetables to get started."
          action="Start shopping"
          onAction={() => router.replace("/(tabs)")}
        />
      </Screen>
    );
  }

  const savings = mrpTotal - total + (quote?.deliveryCharge || 0);

  const footer = (
    <View style={{ paddingHorizontal: 16 }}>
      <Touch
        onPress={() => router.push("/coupons")}
        accessibilityLabel="Apply coupon"
      >
        <View style={[styles.coupon, !!coupon && styles.couponOn]}>
          <View style={styles.couponIcon}>
            <Ionicons name="pricetag" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.couponTitle}>
              {coupon ? `“${coupon}” applied` : "Apply coupon"}
            </Text>
            <Text style={styles.couponSub}>
              {coupon && quote?.discount
                ? `You save ${rupees(quote.discount)}`
                : "Save more with offers"}
            </Text>
          </View>
          {coupon ? (
            <Touch
              hitSlop={10}
              onPress={() => useCheckout.getState().set({ coupon: null })}
              accessibilityLabel="Remove coupon"
            >
              <Text style={styles.remove}>Remove</Text>
            </Touch>
          ) : (
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          )}
        </View>
      </Touch>

      <View style={styles.bill}>
        <Row style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <Text style={styles.sectionTitle}>Bill details</Text>
          {loading && <ActivityIndicator size="small" color={colors.primary} />}
        </Row>
        <BillRow label="Item total (MRP)" value={rupees(mrpTotal)} />
        {mrpTotal > subtotal && (
          <BillRow
            label="Product discount"
            value={`− ${rupees(mrpTotal - subtotal)}`}
            color={colors.primary}
          />
        )}
        {quote?.discount ? (
          <BillRow
            label={`Coupon (${quote.coupon})`}
            value={`− ${rupees(quote.discount)}`}
            color={colors.primary}
          />
        ) : null}
        <BillRow
          label="Delivery fee"
          value={
            quote
              ? quote.deliveryCharge
                ? rupees(quote.deliveryCharge)
                : "FREE"
              : "—"
          }
          color={quote && !quote.deliveryCharge ? colors.primary : undefined}
        />
        {quote?.tax ? (
          <BillRow label="Taxes" value={rupees(quote.tax)} />
        ) : null}
        <Divider />
        <BillRow label="To pay" value={rupees(total)} bold />
        {!address && (
          <Text style={[font.small, { marginTop: 6 }]}>
            Delivery fee is calculated after you choose an address.
          </Text>
        )}
      </View>

      {mrpTotal - total > 0 && (
        <View style={styles.saved}>
          <Ionicons name="happy-outline" size={18} color={colors.primary} />
          <Text style={styles.savedText}>
            You are saving {rupees(savings)} on this order
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <Screen>
      <Header
        title="My cart"
        subtitle={`${lines.length} item${lines.length > 1 ? "s" : ""}`}
        right={
          <Touch
            hitSlop={8}
            onPress={() => useCart.getState().clear()}
            accessibilityLabel="Clear cart"
          >
            <Text style={styles.remove}>Clear</Text>
          </Touch>
        }
      />
      <FlashList
        data={lines}
        keyExtractor={(l) => String(l.variant)}
        renderItem={({ item }) => <Line l={item} />}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 }}
        ListFooterComponent={footer}
      />
      <Footer style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View>
          <Text style={font.small}>Total</Text>
          <Text style={styles.total}>{rupees(total)}</Text>
        </View>
        <Button
          title={
            blocked
              ? "Remove unavailable items"
              : subtotal < min
                ? `Min order ${rupees(min)}`
                : "Proceed to checkout"
          }
          disabled={blocked || subtotal < min}
          onPress={() => {
            if (requireAuth("/checkout", "Login to place your order"))
              router.push("/checkout");
          }}
          style={{ flex: 1 }}
        />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: "row",
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 10,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: BORDER,
    borderColor: colors.border,
  },
  img: {
    width: 76,
    height: 76,
    borderRadius: 14,
    backgroundColor: colors.soft,
    padding: 6,
  },
  imgInner: { width: "100%", height: "100%" },
  name: { fontSize: 13, fontWeight: "600", color: colors.text },
  weight: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: colors.soft,
  },
  weightText: { fontSize: 11, fontWeight: "600", color: colors.muted },
  price: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.2,
  },
  mrp: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.faint,
    textDecorationLine: "line-through",
  },
  offText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.primary,
    marginTop: 2,
  },
  oos: { color: colors.red, fontSize: 12, fontWeight: "700", marginTop: 6 },
  actions: {
    alignItems: "flex-end",
    justifyContent: "space-between",
    alignSelf: "stretch",
    gap: 10,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.soft,
  },

  coupon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    marginTop: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: BORDER,
    borderColor: colors.border,
  },
  couponOn: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  couponIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  couponTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  couponSub: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
    marginTop: 1,
  },

  bill: {
    marginTop: 12,
    padding: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: BORDER,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.2,
  },
  remove: { color: colors.red, fontWeight: "800", fontSize: 13 },
  saved: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    padding: 12,
    marginTop: 12,
  },
  savedText: {
    color: colors.primaryDark,
    fontWeight: "700",
    fontSize: 13,
    flex: 1,
  },
  total: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.4,
  },
});
