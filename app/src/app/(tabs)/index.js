// Home (Zepto-style, green): gradient header with ETA + search, hero banners, category grid,
// product grid, then at the end of the list: promo banners → "Fresh fruits" shelf → "Daily vegetables" shelf.
// Uses <HomeHeader> (full-bleed, handles its own safe-area) and <CompactBar> (fades in on scroll).
import { memo, useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import { Ionicons } from "@expo/vector-icons";
import { useSharedValue } from "react-native-reanimated";
import { SectionTitle, Skeleton, ErrorState, Touch } from "../../components/ui";
import { ProductCard } from "../../components/ProductCard";
import { CartBar } from "../../components/CartBar";
import { HomeHeader, CompactBar } from "../../components/HomeHeader";
import { useApi } from "../../hooks/useApi";
import { useLocation, storeParams } from "../../store/location";
import { useAuth } from "../../store/auth";
import { colors, font } from "../../theme";
import { errMsg } from "../../api/client";

const GAP = 12;
const COLS = 4;
const BANNER_RATIO = 1200 / 400; // width / height of your banner images (3 : 1)
const SHELF_CARD_W = 164;        // width of one product card inside a horizontal shelf
const SHELF_MAX = 10;            // max products per shelf
const CATALOG_LIMIT = 50;        // one request feeds the grid + both shelves

// A product belongs to a shelf when attributes.type (or a tag) matches, e.g. "fruits" / "vegetables".
const isType = (p, type) => p?.attributes?.type === type || p?.tags?.includes(type);

const Banner = memo(({ item, width }) => (
  <Pressable
    onPress={() =>
      item.category
        ? router.push({
            pathname: "/category/[id]",
            params: { id: item.category },
          })
        : router.push({
            pathname: "/products",
            params: { title: item.title || "Fresh Picks" },
          })
    }
    style={[styles.banner, { width }]}
  >
    <Image
      source={item.image}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      transition={200}
    />
  </Pressable>
));

const CategoryTile = memo(({ c, size }) => (
  <Touch
    onPress={() =>
      router.push({
        pathname: "/category/[id]",
        params: { id: c._id, name: c.name },
      })
    }
    style={{ width: size }}
  >
    <View style={[styles.catImg, { width: size, height: size }]}>
      {c.image ? (
        <Image
          source={c.image}
          style={{ width: "100%", height: "100%", borderRadius: 14 }}
          contentFit="cover"
        />
      ) : (
        <Ionicons name="leaf" size={28} color={colors.primary} />
      )}
    </View>
    <Text style={styles.catName} numberOfLines={2}>
      {c.name}
    </Text>
  </Touch>
));

// Horizontal snapping banner slider with its own dots (used for hero + promo).
const BannerSlider = memo(({ data, width, slide, onSlide }) => (
  <View>
    <FlatList
      data={data}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyExtractor={(b) => b._id}
      snapToInterval={width + GAP}
      snapToAlignment="start"
      decelerationRate="fast"
      contentContainerStyle={{ paddingHorizontal: 16, gap: GAP }}
      onMomentumScrollEnd={(e) =>
        onSlide(Math.round(e.nativeEvent.contentOffset.x / (width + GAP)))
      }
      renderItem={({ item }) => <Banner item={item} width={width} />}
    />
    {data.length > 1 && (
      <View style={styles.dots}>
        {data.map((b, i) => (
          <View key={b._id} style={[styles.dot, i === slide && styles.dotOn]} />
        ))}
      </View>
    )}
  </View>
));

// Horizontal product shelf: title + "View all" + a row of ProductCards. Hidden when empty.
const ProductShelf = memo(({ title, data, loading, onViewAll }) => {
  if (!loading && data.length === 0) return null;
  return (
    <View style={{ marginTop: 24 }}>
      <View style={{ paddingHorizontal: 16 }}>
        <SectionTitle title={title} action="View all" onAction={onViewAll} />
      </View>
      {loading ? (
        <View style={styles.shelfSkeleton}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width={SHELF_CARD_W} height={250} radius={14} />
          ))}
        </View>
      ) : (
        <FlatList
          data={data}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(p) => p._id}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: 12, alignItems: "flex-start" }}
          decelerationRate="fast"
          renderItem={({ item }) => <ProductCard product={item} width={SHELF_CARD_W} compact />}
        />
      )}
    </View>
  );
});

export default function Home() {
  const { width } = useWindowDimensions();
  const storeId = useLocation((s) => s.storeId);
  const params = useMemo(() => storeParams(), [storeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const home = useApi("/home", params);
  // One catalog request feeds the "fresh picks" grid and both shelves (split client-side).
  const catalog = useApi(
    "/products",
    useMemo(() => ({ ...params, limit: CATALOG_LIMIT }), [params]),
  );
  const user = useAuth((s) => s.user);
  const bought = useApi(user ? "/me/recently-bought" : null, params);
  const [slide, setSlide] = useState(0); // hero slider dots
  const [promoSlide, setPromoSlide] = useState(0); // promo slider dots (separate)
  const scrollY = useSharedValue(0);

  const bannerW = width - 32;
  const catSize = Math.floor((width - 32 - GAP * (COLS - 1)) / COLS);
  const refresh = useCallback(() => {
    home.refresh();
    catalog.refresh();
    if (user) bought.refresh();
  }, [home, catalog, bought, user]);

  const cats = (home.data?.categories || []).slice(0, 8);
  const heroBanners = useMemo(
    () => (home.data?.banners || []).filter((b) => b.placement === "hero_slider"),
    [home.data?.banners],
  );
  const promo = useMemo(
    () => (home.data?.banners || []).filter((b) => b.placement !== "hero_slider"),
    [home.data?.banners],
  );

  const all = catalog.data || [];
  const picks = useMemo(() => all.slice(0, 10), [all]);
  const fruits = useMemo(() => all.filter((p) => isType(p, "fruits")).slice(0, SHELF_MAX), [all]);
  const veggies = useMemo(() => all.filter((p) => isType(p, "vegetables")).slice(0, SHELF_MAX), [all]);

  // ---- top of the list: header, hero banners, categories, products title ----
  const header = (
    <View>
      <HomeHeader />

      <View style={{ marginTop: 16 }}>
        {home.isLoading ? (
          <Skeleton
            height={Math.round(bannerW / BANNER_RATIO)}
            radius={16}
            style={{ marginHorizontal: 16, width: bannerW }}
          />
        ) : heroBanners.length > 0 ? (
          <BannerSlider data={heroBanners} width={bannerW} slide={slide} onSlide={setSlide} />
        ) : null}
      </View>

      {/* Category grid (4 per row, like Zepto) */}
      <View style={{ paddingHorizontal: 16, marginTop: 22 }}>
        <SectionTitle
          title="Shop by category"
          action="See all"
          onAction={() => router.push("/categories")}
        />
        {home.isLoading ? (
          <View style={styles.catGrid}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} width={catSize} height={catSize + 28} radius={14} />
            ))}
          </View>
        ) : (
          <View style={styles.catGrid}>
            {cats.map((c) => (
              <CategoryTile key={c._id} c={c} size={catSize} />
            ))}
          </View>
        )}
      </View>

      {user && (
        <ProductShelf
          title="Recently bought"
          data={bought.data || []}
          onViewAll={() => router.push("/(tabs)/orders")}
        />
      )}

      <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
        <SectionTitle
          title="Today's fresh picks"
          action="View all"
          onAction={() =>
            router.push({
              pathname: "/products",
              params: { title: "Popular Products" },
            })
          }
        />
      </View>
    </View>
  );

  // ---- end of the list: promo banners, then Fresh fruits, then Daily vegetables ----
  const footer = catalog.isLoading ? null : (
    <View>
      {promo.length > 0 && (
        <View style={{ marginTop: 20 }}>
          <BannerSlider data={promo} width={bannerW} slide={promoSlide} onSlide={setPromoSlide} />
        </View>
      )}
      <ProductShelf
        title="Fresh fruits"
        data={fruits}
        onViewAll={() =>
          router.push({ pathname: "/products", params: { title: "Fresh fruits", type: "fruits" } })
        }
      />
      <ProductShelf
        title="Daily vegetables"
        data={veggies}
        onViewAll={() =>
          router.push({ pathname: "/products", params: { title: "Daily vegetables", type: "vegetables" } })
        }
      />
    </View>
  );

  if (home.error && !home.data)
    return (
      <View style={styles.screen}>
        <ErrorState message={errMsg(home.error)} onRetry={refresh} />
      </View>
    );

  return (
    <View style={styles.screen}>
      <FlashList
        data={catalog.isLoading ? [] : picks}
        numColumns={2}
        keyExtractor={(p) => p._id}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 6 }}>
            <ProductCard product={item} />
          </View>
        )}
        contentContainerStyle={{ paddingBottom: 110 }}
        ListEmptyComponent={
          catalog.isLoading ? (
            <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 16 }}>
              {[0, 1].map((i) => (
                <Skeleton key={i} width="47%" height={250} radius={14} />
              ))}
            </View>
          ) : (
            <Text style={[font.small, { textAlign: "center", padding: 24 }]}>
              No products available in your area yet
            </Text>
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={home.refreshing}
            onRefresh={refresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        onScroll={(e) => {
          scrollY.value = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      />
      <CompactBar scrollY={scrollY} />
      <CartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  banner: {
    aspectRatio: BANNER_RATIO,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.soft,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 5,
    marginTop: 10,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#D5DDD7" },
  dotOn: { width: 18, backgroundColor: colors.primary },

  catGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: GAP,
    rowGap: 14,
  },
  catImg: {
    borderRadius: 14,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  catName: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
    lineHeight: 15,
  },

  shelfSkeleton: { flexDirection: "row", gap: 8, paddingHorizontal: 16 },
});