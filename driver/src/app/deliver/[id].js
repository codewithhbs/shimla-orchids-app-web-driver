// Complete delivery: 4-digit OTP from the customer's app, COD cash confirmation (exact amount, as the
// backend requires) and an optional proof photo, then POST /deliver.
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import Animated, {
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useSWRConfig } from "swr";
import { Screen, Header, Footer } from "../../components/Screen";
import { Button, Loader } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, post, errMsg } from "../../api/client";
import { setActiveOrder } from "../../lib/tracking";
import { rupees, shortId } from "../../lib/format";
import { haptic } from "../../lib/haptics";
import { toast } from "../../components/Toast";
import { colors, font, radius } from "../../theme";

export default function Deliver() {
  const { id } = useLocalSearchParams();
  const { mutate } = useSWRConfig();
  const q = useApi(`/deliveries/${id}`);
  const [otp, setOtp] = useState("");
  const [cash, setCash] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const input = useRef(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));

  const o = q.data?.order || {};
  const cod = o.paymentMethod === "cod";
  const canSubmit = otp.length === 4 && (!cod || cash);

  const takePhoto = async () => {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) return toast("Camera permission needed", "error");
    const r = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      allowsEditing: false,
    });
    if (!r.canceled) setPhoto(r.assets[0]);
  };

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError("");
    try {
      if (photo) {
        const form = new FormData();
        form.append("file", {
          uri: photo.uri,
          name: "proof.jpg",
          type: photo.mimeType || "image/jpeg",
        });
        await api
          .post(`/deliveries/${id}/proof`, form, {
            headers: { "Content-Type": "multipart/form-data" },
            timeout: 60000,
          })
          .catch((e) => toast(`Photo not uploaded: ${errMsg(e)}`, "error")); // never block the delivery on the photo
      }
      await post(`/deliveries/${id}/deliver`, {
        otp,
        ...(cod && { cashCollected: o.total }),
      });
      setActiveOrder(null);
      haptic.success();
      setDone(true);
      mutate((k) =>
        /^\/(deliveries|summary|earnings|cash)/.test(
          Array.isArray(k) ? k[0] : String(k),
        ),
      );
      setTimeout(() => router.dismissTo("/(tabs)"), 1600);
    } catch (e) {
      setError(errMsg(e));
      setOtp("");
      haptic.error();
      shake.value = withSequence(
        ...[10, -10, 8, -8, 0].map((v) => withTiming(v, { duration: 50 })),
      );
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Screen style={{ alignItems: "center", justifyContent: "center" }}>
        <Animated.View entering={ZoomIn.springify()} style={styles.okCircle}>
          <Ionicons name="checkmark" size={64} color="#fff" />
        </Animated.View>
        <Text style={[font.h2, { marginTop: 20 }]}>Order delivered!</Text>
        <Text style={font.small}>{shortId(o.number)} · Great job</Text>
      </Screen>
    );
  }
  if (q.isLoading) return <Loader style={{ flex: 1 }} />;

  return (
    <Screen bg={colors.bgApp} edges={["top"]}>
      <Header title="Complete delivery" subtitle={shortId(o.number)} />
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
      >
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.cardIcon}>
              <Ionicons name="keypad" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={font.h3}>Delivery OTP</Text>
              <Text style={font.small}>
                Ask the customer for the 4-digit code in their app.
              </Text>
            </View>
          </View>
          <Pressable onPress={() => input.current?.focus()}>
            <Animated.View style={[styles.boxes, shakeStyle]}>
              {[0, 1, 2, 3].map((i) => (
                <View
                  key={i}
                  style={[
                    styles.box,
                    otp[i] && styles.boxOn,
                    i === otp.length && styles.boxActive,
                    error && styles.boxErr,
                  ]}
                >
                  <Text style={styles.digit}>{otp[i] || ""}</Text>
                </View>
              ))}
            </Animated.View>
          </Pressable>
          <TextInput
            ref={input}
            value={otp}
            autoFocus
            maxLength={4}
            keyboardType="number-pad"
            caretHidden
            style={styles.hidden}
            onChangeText={(t) => {
              setOtp(t.replace(/\D/g, "").slice(0, 4));
              setError("");
            }}
          />
          {error ? <Text style={styles.err}>{error}</Text> : null}
        </View>

        {cod && (
          <Pressable
            onPress={() => {
              haptic.tap();
              setCash((c) => !c);
            }}
            style={[styles.cash, cash && styles.cashOn]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: cash }}
          >
            <Ionicons
              name={cash ? "checkbox" : "square-outline"}
              size={26}
              color={cash ? colors.primary : colors.muted}
            />
            <View style={{ flex: 1 }}>
              <Text style={font.label}>
                I have collected {rupees(o.total)} in cash
              </Text>
              <Text style={font.small}>
                Collect the exact amount. It is added to your cash in hand.
              </Text>
            </View>
          </Pressable>
        )}

        <View style={[styles.card, { marginTop: 14 }]}>
          <Text style={font.h3}>
            Proof photo <Text style={font.small}>(optional)</Text>
          </Text>
          <Pressable onPress={takePhoto} style={styles.photo}>
            {photo ? (
              <Image
                source={photo.uri}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : (
              <>
                <Ionicons
                  name="camera-outline"
                  size={30}
                  color={colors.muted}
                />
                <Text style={font.small}>Photo of the package at the door</Text>
              </>
            )}
          </Pressable>
          {photo ? (
            <Pressable
              onPress={() => setPhoto(null)}
              style={{ alignSelf: "center", marginTop: 8 }}
            >
              <Text style={{ color: colors.red, fontWeight: "700" }}>
                Remove photo
              </Text>
            </Pressable>
          ) : null}
        </View>
      </KeyboardAwareScrollView>
      <Footer>
        <Button
          title={cod && !cash ? "Confirm cash collected" : "Mark as delivered"}
          icon="checkmark-done"
          loading={busy}
          disabled={!canSubmit}
          onPress={submit}
        />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  boxes: {
    flexDirection: "row",
    gap: 12,
    marginTop: 18,
    justifyContent: "center",
  },
  box: {
    width: 58,
    height: 64,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bgApp,
  },
  boxOn: { borderColor: colors.primary, backgroundColor: colors.card },
  boxActive: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.card,
  },
  boxErr: { borderColor: colors.red },
  digit: { fontSize: 26, fontWeight: "900", color: colors.text },
  hidden: { position: "absolute", opacity: 0, width: 1, height: 1 },
  err: { color: colors.red, marginTop: 12, textAlign: "center" },
  cash: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  cashOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  photo: {
    height: 160,
    marginTop: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    overflow: "hidden",
    backgroundColor: colors.bgApp,
  },
  okCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
