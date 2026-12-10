// Custom bottom tab bar. Lives in normal layout flow (never absolute), so it cannot jump to the top when
// the window changes, and it pads itself by the real nav-bar inset on Android.
import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { haptic } from "../lib/haptics";
import { useInsets } from "../hooks/useInsets";
import { colors, shadow } from "../theme";

const ICON = {
  index: ["Home", "home"],
  history: ["History", "time"],
  earnings: ["Earnings", "wallet"],
  profile: ["Profile", "person"],
};

const Item = memo(({ name, focused, onPress, onLongPress }) => {
  const [label, icon] = ICON[name] || [name, "ellipse"];
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      android_ripple={{
        color: colors.primarySoft,
        borderless: true,
        radius: 36,
      }}
      style={styles.item}
    >
      <View style={[styles.pill, focused && styles.pillOn]}>
        <Ionicons
          name={focused ? icon : `${icon}-outline`}
          size={22}
          color={focused ? colors.primary : colors.faint}
        />
      </View>
      <Text style={[styles.label, focused && styles.labelOn]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
});

export function TabBar({ state, descriptors, navigation }) {
  const { bottom } = useInsets();
  return (
    <View style={[styles.bar, { paddingBottom: bottom + 4 }]}>
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        // `navigation` is not always passed by expo-router; fall back to the per-route one, then to the router.
        const nav = navigation || descriptors?.[route.key]?.navigation;
        return (
          <Item
            key={route.key}
            name={route.name}
            focused={focused}
            onPress={() => {
              if (focused) return;
              haptic.tap();
              const e = nav?.emit?.({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (e?.defaultPrevented) return;
              if (nav?.navigate) nav.navigate(route.name, route.params);
              else
                router.navigate(
                  route.name === "index" ? "/(tabs)" : `/(tabs)/${route.name}`,
                );
            }}
            onLongPress={() =>
              nav?.emit?.({ type: "tabLongPress", target: route.key })
            }
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: colors.card,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadow(8),
  },
  item: { flex: 1, alignItems: "center", gap: 2 },
  pill: {
    width: 56,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  pillOn: { backgroundColor: colors.primarySoft },
  label: { fontSize: 11, fontWeight: "700", color: colors.faint },
  labelOn: { color: colors.primary },
});
