// One-page checkout (Zepto style): address header, savings strip, offers, delivery + items, bill, sticky "Paying via · Pay" bar.
// Address / slot / payment method open as bottom sheets, so the whole flow is a single screen.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSWRConfig } from "swr";
import { Screen, Footer } from "../../components/Screen";
import {
  Button,
  Chip,
  Row,
  BillRow,
  Divider,
  ErrorState,
  IconButton,
  QtyStepper,
  Radio,
  Skeleton,
  Touch,
} from "../../components/ui";
import { addressLine } from "../../components/AddressCard";
import { useApi } from "../../hooks/useApi";
import { useQuote } from "../../hooks/useQuote";
import { useCheckout } from "../../store/checkout";
import { useCart } from "../../store/cart";
import { useAuth } from "../../store/auth";
import { post, errMsg } from "../../api/client";
import { payOnline } from "../../lib/payments";
import { rupees, time12 } from "../../lib/format";
import { haptic } from "../../lib/haptics";
import { toast } from "../../components/Toast";
import { colors, font, radius } from "../../theme";

const ETA = "30–45 mins";
const ONLINE = [
  {
    id: "upi",
    title: "UPI",
    sub: "Google Pay, PhonePe, Paytm & more",
    icon: "phone-portrait-outline",
  },
  {
    id: "card",
    title: "Credit / Debit Card",
    sub: "Visa, Mastercard, RuPay",
    icon: "card-outline",
  },
  {
    id: "netbanking",
    title: "Net Banking",
    sub: "All major Indian banks",
    icon: "business-outline",
  },
  {
    id: "wallet",
    title: "Wallets",
    sub: "Paytm, Mobikwik & others",
    icon: "wallet-outline",
  },
];
const LABEL = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net Banking",
  wallet: "Wallets",
  shimla: "Shimla Wallet",
  cod: "Cash on Delivery",
};
const ICON = {
  upi: "phone-portrait-outline",
  card: "card-outline",
  netbanking: "business-outline",
  wallet: "wallet-outline",
  shimla: "leaf",
  cod: "cash-outline",
};

const dayLabel = (d) => {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  const tmr = new Date(Date.now() + 86400000).toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  if (d === today) return "Today";
  if (d === tmr) return "Tomorrow";
  return new Date(`${d}T00:00:00+05:30`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

function Sheet({ visible, onClose, title, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}
      >
        <View style={styles.grab} />
        <Row style={{ justifyContent: "space-between", marginBottom: 10 }}>
          <Text style={font.h3}>{title}</Text>
          <IconButton name="close" size={18} onPress={onClose} label="Close" />
        </Row>
        {children}
      </View>
    </Modal>
  );
}

function AddressSheet({ visible, onClose }) {
  const { data, isLoading } = useApi("/addresses");
  const selected = useCheckout((s) => s.address);
  return (
    <Sheet visible={visible} onClose={onClose} title="Select delivery address">
      <ScrollView
        style={{ maxHeight: 420 }}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? <Skeleton height={70} radius={14} /> : null}
        {data?.map((a) => (
          <Pressable
            key={a._id}
            style={styles.optRow}
            onPress={() => {
              haptic.tap();
              useCheckout.getState().set({ address: a });
              onClose();
            }}
          >
            <Ionicons
              name={
                /work|office/i.test(a.label || "")
                  ? "briefcase"
                  : /home/i.test(a.label || "")
                    ? "home"
                    : "location"
              }
              size={20}
              color={colors.primary}
            />
            <View style={{ flex: 1 }}>
              <Text style={font.label}>{a.label || "Address"}</Text>
              <Text style={font.small} numberOfLines={2}>
                {addressLine(a)}
              </Text>
              {a.serviceArea === null && (
                <Text style={styles.warn}>Outside delivery area</Text>
              )}
            </View>
            <Radio on={selected?._id === a._id} />
          </Pressable>
        ))}
      </ScrollView>
      <Button
        title="Add new address"
        icon="add"
        variant="outline"
        onPress={() => {
          onClose();
          router.push("/address/form");
        }}
        style={{ marginTop: 12 }}
      />
    </Sheet>
  );
}

function SlotSheet({ visible, onClose, address }) {
  const slot = useCheckout((s) => s.slot);
  const { data, isLoading } = useApi(
    "/delivery-slots",
    address?.pincode ? { pincode: address.pincode } : undefined,
  );
  const days = useMemo(
    () => [...new Set((data || []).map((s) => s.date))],
    [data],
  );
  const [day, setDay] = useState(null);
  const active = day || days[0];
  const pick = (s) => {
    haptic.tap();
    useCheckout.getState().set({ slot: s });
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Choose delivery time">
      <Pressable
        style={[styles.optRow, !slot && styles.optOn]}
        onPress={() => pick(null)}
      >
        <Ionicons name="flash" size={20} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text style={font.label}>Fast delivery</Text>
          <Text style={font.small}>Get it in {ETA}</Text>
        </View>
        <Radio on={!slot} />
      </Pressable>
      {isLoading ? (
        <Skeleton height={80} radius={14} style={{ marginTop: 12 }} />
      ) : days.length ? (
        <>
          <Text style={[font.label, { marginTop: 16, marginBottom: 8 }]}>
            Or schedule
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
          >
            {days.map((d) => (
              <Chip
                key={d}
                label={dayLabel(d)}
                active={active === d}
                onPress={() => setDay(d)}
              />
            ))}
          </ScrollView>
          <ScrollView style={{ maxHeight: 220 }}>
            <View style={styles.grid}>
              {data
                .filter((s) => s.date === active)
                .map((s) => {
                  const on = slot?._id === s._id;
                  const left = s.capacity - s.booked;
                  const full = left <= 0;
                  return (
                    <Pressable
                      key={s._id}
                      disabled={full}
                      onPress={() => pick(s)}
                      style={[
                        styles.slot,
                        on && styles.slotOn,
                        full && { opacity: 0.4 },
                      ]}
                    >
                      <Text style={[styles.slotText, on && { color: "#fff" }]}>
                        {time12(s.start)} – {time12(s.end)}
                      </Text>
                      {left > 0 && left <= 3 && (
                        <Text style={[styles.left, on && { color: "#DCFCE7" }]}>
                          Only {left} left
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
            </View>
          </ScrollView>
        </>
      ) : null}
    </Sheet>
  );
}

function MethodSheet({
  visible,
  onClose,
  method,
  setMethod,
  online,
  balance,
  amount,
}) {
  const walletOk = balance >= amount && amount > 0;
  const Opt = ({ id, title, sub, icon, disabled }) => (
    <Pressable
      disabled={disabled}
      style={[
        styles.optRow,
        method === id && styles.optOn,
        disabled && { opacity: 0.45 },
      ]}
      onPress={() => {
        haptic.tap();
        setMethod(id);
        onClose();
      }}
    >
      <View style={styles.mIcon}>
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={font.label}>{title}</Text>
        <Text style={font.small}>{sub}</Text>
      </View>
      <Radio on={method === id} />
    </Pressable>
  );
  return (
    <Sheet visible={visible} onClose={onClose} title="Select payment method">
      <ScrollView
        style={{ maxHeight: 460 }}
        showsVerticalScrollIndicator={false}
      >
        {online && <Text style={styles.group}>PAY ONLINE</Text>}
        {online && ONLINE.map((m) => <Opt key={m.id} {...m} />)}
        <Text style={styles.group}>WALLET</Text>
        <Opt
          id="shimla"
          title="Shimla Wallet"
          sub={
            walletOk
              ? `Balance ${rupees(balance)}`
              : `Balance ${rupees(balance)} · insufficient`
          }
          icon="leaf"
          disabled={!walletOk}
        />
        <Text style={styles.group}>PAY ON DELIVERY</Text>
        <Opt
          id="cod"
          title="Cash on Delivery"
          sub="Cash or UPI when order arrives"
          icon="cash-outline"
        />
      </ScrollView>
    </Sheet>
  );
}

export default function Checkout() {
  const { address, slot, coupon } = useCheckout();
  const lines = useCart((s) => s.lines);
  const subtotal = useCart((s) => s.subtotal);
  const setQty = useCart((s) => s.setQty);
  const user = useAuth((s) => s.user);
  const { mutate } = useSWRConfig();
  const { data: addresses, isLoading: addrLoading } = useApi("/addresses");
  const { data: site } = useApi("/site-config");
  const { data: wallet } = useApi("/wallet", { limit: 1 });
  const { quote, loading, error } = useQuote(address?._id);

  const online = site?.razorpayEnabled !== false;
  const [method, setMethod] = useState(null);
  const [sheet, setSheet] = useState(null); // 'address' | 'slot' | 'method'
  const [busy, setBusy] = useState(false);
  const placed = useRef(false); // order created: cart is cleared on purpose, don't treat it as "emptied"
  const balance = wallet?.balance || 0;
  const pay = method || (online ? "upi" : "cod");

  // Default / still-valid address selection
  useEffect(() => {
    if (!addresses?.length) return;
    const still = address && addresses.find((a) => a._id === address._id);
    useCheckout.getState().set({
      address: still || addresses.find((a) => a.isDefault) || addresses[0],
    });
  }, [addresses]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cart emptied here (all items removed) → leave
  useEffect(() => {
    if (lines.length || busy || placed.current) return;
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }, [lines.length, busy]);

  const shown = quote?.lines || lines;
  const mrpTotal = useMemo(
    () =>
      lines.reduce(
        (s, l) =>
          s +
          (l.available === false
            ? 0
            : Math.max(l.mrp || 0, l.price || 0) * l.quantity),
        0,
      ),
    [lines],
  );
  const total = quote?.total ?? subtotal;
  const saved = Math.max(0, mrpTotal - subtotal) + (quote?.discount || 0);
  const blocked = shown.some((l) => l.available === false);
  const walletOk = balance >= total && total > 0;

  const done = (order, paid) => {
    placed.current = true;
    useCart.getState().reset();
    useCart.getState().load();
    useCheckout.getState().reset();
    mutate((k) => String(Array.isArray(k) ? k[0] : k).includes("/orders"));
    haptic.success();
    router.dismissAll();
    router.replace({
      pathname: "/checkout/success",
      params: { id: order._id, number: order.number, paid: paid ? "1" : "" },
    });
  };

  const place = async () => {
    if (busy) return;
    if (!address?._id) {
      setSheet("address");
      return;
    }
    if (address.serviceArea === null) {
      toast("We don’t deliver to this address yet", "error");
      setSheet("address");
      return;
    }
    if (pay === "shimla" && !walletOk) {
      toast("Insufficient Shimla Wallet balance.", "error");
      setSheet("method");
      return;
    }
    const paymentMethod =
      pay === "cod" ? "cod" : pay === "shimla" ? "wallet" : "online";
    setBusy(true);
    let created;
    try {
      created = await post("/orders", {
        address: address._id,
        ...(slot && { slot: slot._id }),
        ...(coupon && { coupon }),
        paymentMethod,
      });
      if (paymentMethod !== "online") {
        done(created.order, paymentMethod === "wallet");
        return;
      }
      await payOnline(created.order, created.payment, pay, user, mutate);
      done(created.order, true);
    } catch (e) {
      haptic.error();
      if (created?.order) {
        useCart.getState().load();
        Alert.alert(
          e.cancelled ? "Payment cancelled" : "Payment failed",
          `${e.message}. Your order ${created.order.number} is saved — you can pay for it from My Orders.`,
          [
            {
              text: "View order",
              onPress: () => {
                router.dismissAll();
                router.replace("/(tabs)/orders");
                router.push(`/order/${created.order._id}`);
              },
            },
          ],
        );
      } else toast(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const noAddress = !addrLoading && !address;
  const ctaTitle = noAddress
    ? "Add delivery address"
    : pay === "cod"
      ? `Place Order · ${rupees(total)}`
      : `Pay ${rupees(total)}`;

  return (
    <Screen>
      {/* Address header */}
      <View style={styles.head}>
        <IconButton
          name="chevron-back"
          label="Back"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/cart")
          }
        />
        <Pressable
          style={{ flex: 1 }}
          onPress={() =>
            noAddress ? router.push("/address/form") : setSheet("address")
          }
        >
          <Row gap={4}>
            <Text style={styles.addrTitle} numberOfLines={1}>
              {address?.label || "Add address"}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.text} />
          </Row>
          <Text style={font.small} numberOfLines={1}>
            {address ? addressLine(address) : "Choose where to deliver"}
          </Text>
        </Pressable>
      </View>
      {saved > 0 && (
        <View style={styles.saveStrip}>
          <Text style={styles.saveText}>
            Yay! You saved{" "}
            <Text style={{ fontWeight: "900" }}>{rupees(saved)}</Text> on this
            order
          </Text>
        </View>
      )}

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Offers */}
        <View style={styles.card}>
          <Touch onPress={() => router.push("/coupons")} style={styles.offer}>
            <View style={styles.offerIcon}>
              <Ionicons name="pricetag" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cap}>
                {coupon ? "COUPON APPLIED" : "COUPONS & OFFERS"}
              </Text>
              <Text style={font.label}>
                {coupon
                  ? `“${coupon}”${quote?.discount ? ` · You save ${rupees(quote.discount)}` : ""}`
                  : "Apply a coupon to save more"}
              </Text>
            </View>
            {coupon ? (
              <Text
                onPress={() => useCheckout.getState().set({ coupon: null })}
                style={styles.removeBtn}
              >
                Remove
              </Text>
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            )}
          </Touch>
        </View>

        {/* Delivery + items */}
        <View style={styles.card}>
          <View style={styles.delRow}>
            <View style={styles.clock}>
              <Ionicons name="time-outline" size={22} color={colors.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.delTitle}>
                {slot
                  ? `${dayLabel(slot.date)}, ${time12(slot.start)} – ${time12(slot.end)}`
                  : `Delivering in ${ETA}`}
              </Text>
              <Text style={font.small}>
                {shown.length} item{shown.length > 1 ? "s" : ""}
              </Text>
            </View>
            <Touch onPress={() => setSheet("slot")} style={styles.schedule}>
              <Ionicons name="calendar" size={15} color={colors.orange} />
              <Text style={styles.scheduleText}>Schedule</Text>
            </Touch>
          </View>
          {shown.map((l) => {
            const lineMrp = l.mrp > l.price ? l.mrp * l.quantity : 0;
            return (
              <View key={String(l.variant)} style={styles.item}>
                <View style={styles.itemImg}>
                  <Image
                    source={l.image}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="contain"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {l.name}
                  </Text>
                  <Text style={font.small}>{l.label}</Text>
                </View>
                {l.available === false ? (
                  <Text style={styles.oos}>Unavailable</Text>
                ) : (
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <QtyStepper
                      small
                      value={l.quantity}
                      onChange={(q) => setQty(l.variant, q)}
                    />
                    <Row gap={5}>
                      {lineMrp > 0 && (
                        <Text style={styles.mrp}>{rupees(lineMrp)}</Text>
                      )}
                      <Text style={styles.itemPrice}>
                        {rupees(l.total ?? l.price * l.quantity)}
                      </Text>
                    </Row>
                  </View>
                )}
              </View>
            );
          })}
          <Pressable
            onPress={() => router.navigate("/(tabs)")}
            style={styles.more}
          >
            <Text style={styles.moreText}>
              Forgot something?{" "}
              <Text style={{ color: colors.primary, fontWeight: "800" }}>
                Add More Items
              </Text>
            </Text>
          </Pressable>
        </View>

        {/* Bill */}
        {error ? (
          <ErrorState message={error} />
        ) : (
          <View style={styles.cardPad}>
            <Row style={{ justifyContent: "space-between", marginBottom: 4 }}>
              <Text style={font.h3}>Bill details</Text>
              {loading && (
                <ActivityIndicator size="small" color={colors.primary} />
              )}
            </Row>
            {quote ? (
              <>
                <BillRow label="Item total" value={rupees(quote.subtotal)} />
                {quote.discount ? (
                  <BillRow
                    label={`Coupon (${quote.coupon || coupon})`}
                    value={`− ${rupees(quote.discount)}`}
                    color={colors.primary}
                  />
                ) : null}
                <BillRow
                  label="Delivery fee"
                  value={
                    quote.deliveryCharge ? rupees(quote.deliveryCharge) : "FREE"
                  }
                  color={!quote.deliveryCharge ? colors.primary : undefined}
                />
                {quote.tax ? (
                  <BillRow label="Taxes" value={rupees(quote.tax)} />
                ) : null}
                <Divider />
                <BillRow label="To pay" value={rupees(quote.total)} bold />
              </>
            ) : (
              <Text style={font.small}>
                {address
                  ? "Calculating…"
                  : "Add an address to see delivery fee & total."}
              </Text>
            )}
          </View>
        )}
        <Row style={{ justifyContent: "center" }} gap={6}>
          <Ionicons name="shield-checkmark" size={14} color={colors.muted} />
          <Text style={font.small}>
            Safe & secure payments{online ? " via Razorpay" : ""}
          </Text>
        </Row>
      </ScrollView>

      {/* Sticky pay bar */}
      <Footer style={styles.foot}>
        <Pressable
          onPress={() => setSheet("method")}
          style={styles.via}
          disabled={busy}
        >
          <View style={styles.viaIcon}>
            <Ionicons name={ICON[pay]} size={22} color={colors.primary} />
          </View>
          <View>
            <Row gap={2}>
              <Text style={styles.cap}>PAYING VIA</Text>
              <Ionicons name="chevron-down" size={13} color={colors.text} />
            </Row>
            <Text style={styles.viaName} numberOfLines={1}>
              {LABEL[pay]}
            </Text>
          </View>
        </Pressable>
        <Button
          title={ctaTitle}
          onPress={noAddress ? () => router.push("/address/form") : place}
          loading={busy}
          disabled={busy || (!noAddress && (!quote || loading || blocked))}
          style={{ flex: 1 }}
        />
      </Footer>

      <AddressSheet
        visible={sheet === "address"}
        onClose={() => setSheet(null)}
      />
      <SlotSheet
        visible={sheet === "slot"}
        onClose={() => setSheet(null)}
        address={address}
      />
      <MethodSheet
        visible={sheet === "method"}
        onClose={() => setSheet(null)}
        method={pay}
        setMethod={setMethod}
        online={online}
        balance={balance}
        amount={total}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#fff",
  },
  addrTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: colors.text,
    maxWidth: "85%",
  },
  saveStrip: {
    backgroundColor: colors.primarySoft,
    paddingVertical: 8,
    alignItems: "center",
  },
  saveText: { color: colors.primaryDark, fontSize: 13, fontWeight: "600" },
  body: { backgroundColor: "#F4F6F4" },
  card: {
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPad: {
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  offer: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  offerIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  cap: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.muted,
    letterSpacing: 0.6,
  },
  removeBtn: { color: colors.red, fontWeight: "800", fontSize: 13 },
  delRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  clock: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  delTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  schedule: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1.2,
    borderColor: "#FDBA74",
    backgroundColor: colors.orangeSoft,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  scheduleText: { fontWeight: "800", color: colors.text, fontSize: 13 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  itemImg: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: colors.soft,
    padding: 4,
  },
  itemName: { fontSize: 13.5, fontWeight: "600", color: colors.text },
  itemPrice: { fontSize: 14, fontWeight: "800", color: colors.primaryDark },
  mrp: {
    fontSize: 12,
    color: colors.faint,
    textDecorationLine: "line-through",
  },
  oos: { color: colors.red, fontWeight: "800", fontSize: 12 },
  more: { padding: 14, alignItems: "center" },
  moreText: { fontSize: 14, fontWeight: "600", color: colors.text },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  via: { flexDirection: "row", alignItems: "center", gap: 10, maxWidth: "42%" },
  viaIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  viaName: { fontSize: 15, fontWeight: "900", color: colors.text },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  grab: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: 12,
  },
  optRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1.2,
    borderColor: colors.border,
    marginBottom: 8,
  },
  optOn: { borderColor: colors.primary, backgroundColor: colors.mint },
  mIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  group: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.muted,
    letterSpacing: 0.8,
    marginTop: 8,
    marginBottom: 8,
  },
  warn: { color: colors.red, fontSize: 11, fontWeight: "700", marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  slot: {
    width: "48%",
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  slotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotText: { fontWeight: "700", color: colors.text, fontSize: 13 },
  left: { fontSize: 10, color: colors.red, fontWeight: "700", marginTop: 2 },
});
