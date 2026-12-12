// Product tiles (green, Zepto-style). Same exports + store hooks as before (ProductCard, ProductRow,
// firstVariant, lineOf), so it's a drop-in replacement.
//
// Card layout (matches the reference image):
//   [ image tile: ribbon, heart, 8 mins ]
//   Name
//   [ weight chip ]
//   ₹45 ₹54                      ₹9 OFF
//   [ − 1 + ]  [ 🛒 Add ]          ← pick quantity, then Add
// Once the item is in the cart the action row becomes one full-width green − qty + stepper.
import { memo, useCallback, useState } from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { rupees, offPercent, badgeColor } from '../lib/format';
import { useCart, useQty } from '../store/cart';
import { useWishlist, useIsWished } from '../store/wishlist';
import { openWeightSheet } from './WeightSheet';
import { Touch } from './ui';

const Z = {
  brand: '#1B8A3A',
  brandDark: '#0F5C26',
  deep: '#0F4A24',
  text: '#1A1A1A',
  sub: '#6B7280',
  faint: '#A3ABA5',
  line: '#E6EBE7',
  tile: '#F5F8F5',
  chip: '#EEF6EF',
  chipLine: '#D6E7D9',
  green: '#0A7A33',
  red: '#E53935',
};

export const firstVariant = (p) => p?.variants?.find((v) => v.available > 0) || p?.variants?.[0];
export const lineOf = (p, v) => ({ name: p.name, label: v.label, image: p.images?.[0], price: v.price, mrp: v.mrp });

// ---- steppers ----------------------------------------------------------------------------
// Filled green stepper: used once an item is in the cart.
function CartStepper({ value, max, onChange, style }) {
  return (
    <View style={[styles.cartStepper, style]}>
      <Pressable hitSlop={8} onPress={() => onChange(value - 1)} style={styles.stepBtn} accessibilityLabel="Decrease quantity">
        <Ionicons name={value === 1 ? 'trash-outline' : 'remove'} size={17} color="#fff" />
      </Pressable>
      <Text style={styles.cartQty}>{value}</Text>
      <Pressable hitSlop={8} disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))} style={[styles.stepBtn, value >= max && { opacity: 0.4 }]} accessibilityLabel="Increase quantity">
        <Ionicons name="add" size={17} color="#fff" />
      </Pressable>
    </View>
  );
}

// Outlined selector: pick how many before pressing Add.
function PickQty({ value, max, onChange }) {
  return (
    <View style={styles.pick}>
      <Pressable hitSlop={6} disabled={value <= 1} onPress={() => onChange(value - 1)} style={[styles.pickBtn, value <= 1 && { opacity: 0.35 }]} accessibilityLabel="Decrease quantity">
        <Ionicons name="remove" size={16} color={Z.text} />
      </Pressable>
      <Text style={styles.pickQty}>{value}</Text>
      <Pressable hitSlop={6} disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))} style={[styles.pickBtn, value >= max && { opacity: 0.35 }]} accessibilityLabel="Increase quantity">
        <Ionicons name="add" size={16} color={Z.brand} />
      </Pressable>
    </View>
  );
}

// ---- action row for the grid card --------------------------------------------------------
// Keyed by variant id in the card, so the picked quantity resets when FlashList recycles the view.
function ActionRow({ product }) {
  const v = firstVariant(product);
  const inCart = useQty(v?._id);
  const setQty = useCart((s) => s.setQty);
  const [n, setN] = useState(1);
  const multi = (product.variants?.length || 0) > 1;
  const max = v ? Math.min(50, v.available) : 0;

  const add = useCallback(() => {
    if (multi) return openWeightSheet(product);
    setQty(v._id, Math.min(max, (inCart || 0) + n), lineOf(product, v));
    setN(1);
  }, [multi, product, setQty, v, inCart, n, max]);

  if (!v || v.available <= 0) {
    return (
      <View style={styles.oosBtn}>
        <Text style={styles.oosText}>Out of stock</Text>
      </View>
    );
  }
  if (inCart > 0 && !multi) {
    return <CartStepper value={inCart} max={max} onChange={(q) => setQty(v._id, q, lineOf(product, v))} />;
  }
  return (
    <View style={styles.actions}>
      {!multi && <PickQty value={n} max={max} onChange={setN} />}
      <Touch onPress={add} hapticType="tap" style={styles.addBtn} accessibilityLabel={`Add ${product.name}`}>
        <Ionicons name="cart" size={15} color="#fff" />
        <Text style={styles.addText}>Add</Text>
      </Touch>
    </View>
  );
}

// ---- compact add control for the horizontal row ------------------------------------------
function RowAdd({ product }) {
  const v = firstVariant(product);
  const qty = useQty(v?._id);
  const setQty = useCart((s) => s.setQty);
  const multi = (product.variants?.length || 0) > 1;
  const add = useCallback(() => {
    if (multi) return openWeightSheet(product);
    setQty(v._id, 1, lineOf(product, v));
  }, [multi, product, setQty, v]);

  if (!v || v.available <= 0) return <Text style={styles.oosText}>Out of stock</Text>;
  if (qty > 0 && !multi) return <CartStepper value={qty} max={Math.min(50, v.available)} onChange={(q) => setQty(v._id, q, lineOf(product, v))} style={{ width: 84, height: 32 }} />;
  return (
    <Touch onPress={add} hapticType="tap" style={styles.rowAdd} accessibilityLabel={`Add ${product.name}`}>
      <Text style={styles.rowAddText}>ADD</Text>
    </Touch>
  );
}

// ---- small pieces ------------------------------------------------------------------------
function Heart({ id }) {
  const on = useIsWished(id);
  const toggle = useWishlist((s) => s.toggle);
  return (
    <Pressable hitSlop={10} onPress={() => toggle(id)} style={styles.heart} accessibilityLabel={on ? 'Remove from wishlist' : 'Add to wishlist'}>
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={16} color={on ? Z.brand : Z.faint} />
    </Pressable>
  );
}

function DiscountTag({ percent }) {
  if (!percent || percent <= 0) return null;
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{percent}%</Text>
      <Text style={styles.tagOff}>OFF</Text>
    </View>
  );
}

function Eta({ style }) {
  return (
    <View style={[styles.eta, style]}>
      <Ionicons name="flash" size={10} color={Z.deep} />
      <Text style={styles.etaText}>8 mins</Text>
    </View>
  );
}

// Admin-set labels: New Arrival, Imported …
function Badges({ badges, max = 1, style }) {
  if (!badges?.length) return null;
  return (
    <View style={[styles.badgeRow, style]} pointerEvents="none">
      {badges.slice(0, max).map((b) => (
        <View key={b} style={[styles.badge, { backgroundColor: badgeColor(b) }]}>
          <Text style={styles.badgeText} numberOfLines={1}>{b}</Text>
        </View>
      ))}
    </View>
  );
}

// ---- grid card ---------------------------------------------------------------------------
export const ProductCard = memo(({ product, width, compact }) => {
  const v = firstVariant(product);
  const off = v ? offPercent(v.mrp, v.price) : 0;
  const saved = v && v.mrp > v.price ? v.mrp - v.price : 0;
  const oos = !v || v.available <= 0;
  const multi = (product.variants?.length || 0) > 1;

  return (
    <Pressable onPress={() => router.push(`/product/${product.slug}`)} style={[styles.card, width && { width }, compact && styles.cardCompact]}>
      <View style={[styles.imgWrap, compact && styles.imgCompact]}>
        {/* recyclingKey lets expo-image reuse the view in FlashList without flashing the old image */}
        <Image
          source={product.images?.[0]}
          recyclingKey={product._id}
          style={[styles.img, oos && { opacity: 0.45 }]}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
        />
        <DiscountTag percent={off} />
        <Heart id={product._id} />
        {!oos && <Eta style={styles.etaPos} />}
        <Badges badges={product.badges} style={styles.badgePos} />
      </View>

      <View style={[styles.body, compact && styles.bodyCompact]}>
        <View>
          <Text style={[styles.name, compact && { minHeight: 36 }]} numberOfLines={2}>{product.name}</Text>
          {(multi || !!v?.label) && (
            <View style={styles.weight}>
              <Text style={styles.weightText} numberOfLines={1}>{multi ? `${product.variants.length} options` : v.label}</Text>
              {multi && <Ionicons name="chevron-down" size={12} color={Z.sub} />}
            </View>
          )}
        </View>

        <View style={styles.bottom}>
          <View style={styles.priceRow}>
            <View style={styles.priceLeft}>
              <Text style={styles.price}>{v ? rupees(v.price) : '—'}</Text>
              {saved > 0 && <Text style={styles.mrp}>{rupees(v.mrp)}</Text>}
            </View>
            {saved > 0 && <Text style={styles.save}>{rupees(saved)} OFF</Text>}
          </View>
          <ActionRow key={v?._id} product={product} />
        </View>
      </View>
    </Pressable>
  );
}, (a, b) => a.product === b.product && a.width === b.width && a.compact === b.compact);

// ---- horizontal row (search results, popular products) -----------------------------------
export const ProductRow = memo(({ product }) => {
  const v = firstVariant(product);
  const off = v ? offPercent(v.mrp, v.price) : 0;
  const saved = v && v.mrp > v.price ? v.mrp - v.price : 0;

  return (
    <Pressable onPress={() => router.push(`/product/${product.slug}`)} style={styles.row}>
      <View style={styles.rowImg}>
        <Image source={product.images?.[0]} recyclingKey={product._id} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" />
        <DiscountTag percent={off} />
      </View>

      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
        {!!v?.label && (
          <View style={styles.weight}>
            <Text style={styles.weightText}>{v.label}</Text>
          </View>
        )}
        <Badges badges={product.badges} max={2} />
        <View style={styles.rowPrice}>
          <Text style={styles.price}>{v ? rupees(v.price) : '—'}</Text>
          {saved > 0 && <Text style={styles.mrp}>{rupees(v.mrp)}</Text>}
          {saved > 0 && <Text style={styles.save}>{rupees(saved)} OFF</Text>}
        </View>
      </View>

      <RowAdd product={product} />
    </Pressable>
  );
}, (a, b) => a.product === b.product);

// ---- styles ------------------------------------------------------------------------------
const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    margin: 4,
    padding: 8,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: Z.line,
  },
  // compact = used inside horizontal shelves: fixed natural height, no stretching to fill the list
  cardCompact: { flex: 0 },
  imgCompact: { aspectRatio: 1.3 },
  bodyCompact: { flex: 0 },
  imgWrap: { aspectRatio: 1.12, borderRadius: 10, backgroundColor: Z.tile, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },

  // body: name + chip on top, price + actions pinned to the bottom so every card in a row lines up
  body: { flex: 1, paddingTop: 8, paddingHorizontal: 2, justifyContent: 'space-between', gap: 8 },
  bottom: { gap: 6 },

  name: { fontSize: 14, fontWeight: '700', color: Z.text, lineHeight: 18 },
  weight: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: Z.chip,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: Z.chipLine,
  },
  weightText: { fontSize: 11.5, color: Z.sub, fontWeight: '600' },
  badgeRow: { flexDirection: 'row', gap: 4 },
  badgePos: { position: 'absolute', right: 6, bottom: 6, maxWidth: '55%' },
  badge: { flexShrink: 1, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  badgeText: { color: '#fff', fontSize: 9.5, fontWeight: '800' },

  priceRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 4 },
  priceLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 5, flexShrink: 1 },
  price: { fontSize: 17, fontWeight: '800', color: Z.text, letterSpacing: -0.3 },
  mrp: { fontSize: 12, color: Z.faint, textDecorationLine: 'line-through' },
  save: { fontSize: 11.5, fontWeight: '800', color: Z.green },

  // actions
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pick: {
    width: 68,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Z.line,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  pickBtn: { width: 20, height: 34, alignItems: 'center', justifyContent: 'center' },
  pickQty: { fontSize: 14, fontWeight: '800', color: Z.text, minWidth: 14, textAlign: 'center' },
  addBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: Z.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  addText: { color: '#fff', fontSize: 14, fontWeight: '800' },

  cartStepper: {
    height: 36,
    borderRadius: 10,
    backgroundColor: Z.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  stepBtn: { width: 32, height: 34, alignItems: 'center', justifyContent: 'center' },
  cartQty: { color: '#fff', fontSize: 15, fontWeight: '800' },

  oosBtn: { height: 36, borderRadius: 10, backgroundColor: '#F3F4F3', alignItems: 'center', justifyContent: 'center' },
  oosText: { fontSize: 12, color: Z.red, fontWeight: '700' },

  // image overlays
  tag: {
    position: 'absolute',
    top: 0,
    left: 8,
    backgroundColor: Z.deep,
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: 5,
    alignItems: 'center',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  tagText: { color: '#fff', fontSize: 11, fontWeight: '800', lineHeight: 13 },
  tagOff: { color: '#fff', fontSize: 8, fontWeight: '800', lineHeight: 9, letterSpacing: 0.4 },
  heart: { position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  etaPos: { position: 'absolute', left: 6, bottom: 6 },
  eta: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  etaText: { fontSize: 10, fontWeight: '800', color: Z.deep },

  // row variant
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: Z.line,
  },
  rowImg: { width: 80, height: 80, borderRadius: 10, backgroundColor: Z.tile, overflow: 'hidden' },
  rowPrice: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' },
  rowAdd: { minWidth: 64, height: 32, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1.2, borderColor: Z.brand, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  rowAddText: { color: Z.brand, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
});