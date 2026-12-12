// Product detail (Zepto-style, green). Shows everything the API returns: images, category, name, short
// description, rating, price / MRP / savings, tax note, pack sizes (with stock), max-per-order, coupon,
// quick facts (shelf life, storage, returns), product details table (type, variety, unit, season, organic,
// SKU, HSN, tax), tags, about and reviews. No entry animations; only press feedback remains.
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen, Footer } from '../../components/Screen';
import { Button, IconButton, QtyStepper, Row, Skeleton, ErrorState, Touch } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { useCart } from '../../store/cart';
import { useWishlist, useIsWished } from '../../store/wishlist';
import { storeParams, useLocation } from '../../store/location';
import { rupees, offPercent, ago, stripHtml, badgeColor } from '../../lib/format';
import { errMsg } from '../../api/client';
import { haptic } from '../../lib/haptics';
import { toast } from '../../components/Toast';
import { colors, font, radius } from '../../theme';

const cap = (s) => (s ? String(s).replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '');

export default function ProductDetail() {
  const { slug } = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const storeId = useLocation((s) => s.storeId);
  const params = useMemo(() => storeParams(), [storeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: p, error, isLoading, refresh } = useApi(`/products/${slug}`, params);
  const { data: coupons } = useApi('/coupons', params);
  const [vid, setVid] = useState(null);
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const wished = useIsWished(p?._id);
  const setCart = useCart((s) => s.setQty);

  const variant = useMemo(
    () => p?.variants?.find((v) => v._id === vid) || p?.variants?.find((v) => v.available > 0) || p?.variants?.[0],
    [p, vid],
  );
  const vKey = variant?._id;
  const inCart = useCart((s) => (vKey ? s.qty[vKey] || 0 : 0));

  const rating = useMemo(() => {
    if (p?.ratingCount > 0) return { avg: p.ratingAvg, n: p.ratingCount };
    const r = p?.reviews || [];
    return r.length ? { avg: r.reduce((s, x) => s + x.rating, 0) / r.length, n: r.length } : null;
  }, [p]);

  if (error && !p) return <Screen><ErrorState message={errMsg(error)} onRetry={refresh} /></Screen>;
  if (isLoading || !p) {
    return (
      <Screen>
        <Skeleton height={340} radius={0} />
        <View style={{ padding: 16, gap: 12 }}>
          <Skeleton width="70%" height={24} /><Skeleton width="45%" /><Skeleton height={64} /><Skeleton height={64} />
        </View>
      </Screen>
    );
  }

  const off = variant ? offPercent(variant.mrp, variant.price) : 0;
  const saved = variant && variant.mrp > variant.price ? variant.mrp - variant.price : 0;
  const images = p.images?.length ? p.images : [null];
  const out = !variant || variant.available <= 0;
  // maxOrderQty 0 means "no limit"
  const maxQty = Math.max(1, Math.min(50, variant?.available || 1, p.maxOrderQty > 0 ? p.maxOrderQty : 50));
  const lowStock = variant && variant.available > 0 && variant.available <= 10;

  const add = () => {
    setCart(variant._id, Math.min(qty, maxQty), { name: p.name, label: variant.label, image: p.images?.[0], price: variant.price, mrp: variant.mrp });
    haptic.success();
    toast('Added to cart', 'success');
  };
  const share = () => Share.share({ message: `${p.name} – fresh at Shimla Orchids` }).catch(() => {});

  const details = [
    ['Category', p.category?.name],
    ['Type', cap(p.attributes?.type)],
    ['Variety', cap(p.attributes?.subType)],
    ['Unit', cap(p.attributes?.unit)],
    ['Season', cap(p.attributes?.season)],
    ['Shelf life', p.shelfLife],
    ['Storage', p.storageTip],
    ['Organic', p.isOrganic ? 'Yes' : 'No'],
    ['Perishable', p.isPerishable ? 'Yes' : 'No'],
    ['Returnable', p.returnable ? 'Yes' : 'No'],
    ['GST', `${p.taxPercent || 0}%`],
    ['HSN code', p.hsnCode],
    ['SKU', variant?.sku || p.sku],
  ].filter(([, v]) => v);

  return (
    <Screen edges={[]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* ---------- gallery ---------- */}
        <View style={[styles.gallery, { paddingTop: insets.top + 56 }]}>
          <FlatList
            data={images}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(_, i) => String(i)}
            onMomentumScrollEnd={(e) => setImg(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <View style={{ width, height: 280, alignItems: 'center', justifyContent: 'center' }}>
                {item
                  ? <Image source={item} style={{ width: width * 0.8, height: 270 }} contentFit="contain" transition={150} />
                  : <Ionicons name="image-outline" size={64} color={colors.faint} />}
              </View>
            )}
          />
          <TopBar top={insets.top + 8} wished={wished} onWish={() => useWishlist.getState().toggle(p._id)} onShare={share} />
          {off > 0 && (
            <View style={styles.ribbon}>
              <Text style={styles.ribbonPct}>{off}%</Text>
              <Text style={styles.ribbonOff}>OFF</Text>
            </View>
          )}
          {images.length > 1 && (
            <View style={styles.dots}>
              {images.map((_, i) => <View key={i} style={[styles.dot, i === img && styles.dotOn]} />)}
            </View>
          )}
        </View>

        {/* ---------- title, rating, price ---------- */}
        <View style={styles.block}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {!!p.category?.name && <View style={styles.catChip}><Text style={styles.catChipText}>{p.category.name}</Text></View>}
            {p.isOrganic && <View style={[styles.catChip, { backgroundColor: colors.primarySoft }]}><Ionicons name="leaf" size={11} color={colors.primaryDark} /><Text style={[styles.catChipText, { color: colors.primaryDark }]}>Organic</Text></View>}
          </Row>
          {p.badges?.length > 0 && (
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 6 }}>
              {p.badges.map((b) => <View key={b} style={[styles.catChip, { backgroundColor: badgeColor(b) }]}><Text style={[styles.catChipText, { color: '#fff' }]}>{b}</Text></View>)}
            </Row>
          )}
          <Text style={styles.name}>{p.name}</Text>
          {!!p.shortDescription && <Text style={styles.short}>{p.shortDescription}</Text>}

          <Row gap={10} style={{ marginTop: 10, flexWrap: 'wrap' }}>
            {rating ? (
              <View style={styles.ratingPill}>
                <Ionicons name="star" size={12} color="#fff" />
                <Text style={styles.ratingText}>{rating.avg.toFixed(1)}</Text>
                <Text style={styles.ratingCount}>({rating.n})</Text>
              </View>
            ) : (
              <Text style={font.small}>No ratings yet</Text>
            )}
            <View style={styles.eta}><Ionicons name="flash" size={12} color={colors.deep} /><Text style={styles.etaText}>Delivery in 30–45 mins</Text></View>
          </Row>

          <Row gap={10} style={{ marginTop: 14, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <Text style={styles.price}>{variant ? rupees(variant.price) : '—'}</Text>
            {saved > 0 && <Text style={styles.mrp}>{rupees(variant.mrp)}</Text>}
            {saved > 0 && <View style={styles.saveChip}><Text style={styles.saveText}>{rupees(saved)} OFF</Text></View>}
          </Row>
          <Text style={[font.small, { marginTop: 2 }]}>
            {p.taxPercent > 0 ? `Inclusive of ${p.taxPercent}% GST` : 'Inclusive of all taxes'}
            {variant?.label ? `  ·  ${variant.label}` : ''}
          </Text>
          {lowStock && <Text style={styles.low}>Only {variant.available} left in stock</Text>}
          {p.maxOrderQty > 0 && <Text style={font.small}>Max {p.maxOrderQty} per order</Text>}
        </View>

        <View style={styles.gap} />

        {/* ---------- pack sizes ---------- */}
        <View style={styles.block}>
          <Text style={styles.title}>Select pack size</Text>
          <View style={styles.variants}>
            {p.variants.map((v) => {
              const on = v._id === vKey;
              const vOut = v.available <= 0;
              const vOff = offPercent(v.mrp, v.price);
              return (
                <Touch
                  key={v._id}
                  disabled={vOut}
                  hapticType="tap"
                  onPress={() => { setVid(v._id); setQty(1); }}
                  style={[styles.variant, on && styles.variantOn]}
                >
                  {on && <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={styles.variantCheck} />}
                  <Text style={[styles.variantLabel, on && { color: colors.deep }]}>{v.label}</Text>
                  <Row gap={6} style={{ alignItems: 'baseline' }}>
                    <Text style={styles.variantPrice}>{rupees(v.price)}</Text>
                    {vOff > 0 && <Text style={styles.variantMrp}>{rupees(v.mrp)}</Text>}
                  </Row>
                  {vOut
                    ? <Text style={[styles.variantNote, { color: colors.red }]}>Out of stock</Text>
                    : vOff > 0 ? <Text style={styles.variantNote}>{vOff}% off</Text> : null}
                </Touch>
              );
            })}
            {!p.variants.length && <Text style={[font.small, { color: colors.red }]}>Not available in your area</Text>}
          </View>

          {coupons?.[0] && (
            <View style={styles.offer}>
              <Ionicons name="pricetag" size={18} color={colors.primary} />
              <Text style={[font.label, { flex: 1 }]} numberOfLines={2}>
                {coupons[0].title || `Use code ${coupons[0].code}`} <Text style={{ color: colors.primary }}>· {coupons[0].code}</Text>
              </Text>
            </View>
          )}
        </View>

        <View style={styles.gap} />

        {/* ---------- quick facts ---------- */}
        <View style={styles.block}>
          <View style={styles.facts}>
            <Fact icon="time-outline" label="Shelf life" value={p.shelfLife || '—'} />
            <Fact icon="snow-outline" label="Storage" value={p.storageTip || '—'} />
            <Fact icon={p.returnable ? 'refresh-outline' : 'close-circle-outline'} label="Returns" value={p.returnable ? 'Returnable' : 'Non-returnable'} />
          </View>
        </View>

        <View style={styles.gap} />

        {/* ---------- product details ---------- */}
        <View style={styles.block}>
          <Text style={styles.title}>Product details</Text>
          <View style={styles.table}>
            {details.map(([k, v], i) => (
              <View key={k} style={[styles.tRow, i === details.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={styles.tKey}>{k}</Text>
                <Text style={styles.tVal} numberOfLines={2}>{v}</Text>
              </View>
            ))}
          </View>
          {p.tags?.length > 0 && (
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 12 }}>
              {p.tags.map((t) => <Pressable key={t} onPress={() => router.push({ pathname: '/search', params: { q: t } })} style={styles.tag}><Text style={styles.tagText}>{cap(t)}</Text></Pressable>)}
            </Row>
          )}
        </View>

        {!!p.description && (
          <>
            <View style={styles.gap} />
            <View style={styles.block}>
              <Text style={styles.title}>About this product</Text>
              <Text style={styles.about}>{stripHtml(p.description)}</Text>
            </View>
          </>
        )}

        <View style={styles.gap} />

        {/* ---------- reviews ---------- */}
        <View style={styles.block}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.title}>Ratings & reviews</Text>
            {rating && <Text style={font.small}>{rating.avg.toFixed(1)} · {rating.n} rating{rating.n > 1 ? 's' : ''}</Text>}
          </Row>
          {p.reviews?.length ? (
            p.reviews.slice(0, 5).map((r) => (
              <View key={r._id} style={styles.review}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={font.label}>{r.user?.name || 'Customer'}</Text>
                  <Row gap={2}>{[1, 2, 3, 4, 5].map((i) => <Ionicons key={i} name={i <= r.rating ? 'star' : 'star-outline'} size={13} color={colors.accent} />)}</Row>
                </Row>
                {r.comment ? <Text style={[font.body, { marginTop: 6, color: colors.muted }]}>{r.comment}</Text> : null}
                <Text style={[font.small, { marginTop: 4 }]}>{ago(r.createdAt)}</Text>
              </View>
            ))
          ) : (
            <Text style={[font.small, { marginTop: 8 }]}>No reviews yet. Be the first to review after your order.</Text>
          )}
        </View>
      </ScrollView>

      {/* ---------- footer ---------- */}
      <Footer style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {inCart ? (
          <>
            <QtyStepper value={inCart} max={maxQty} onChange={(q) => setCart(variant._id, q)} />
            <Button title="Go to cart" icon="basket" onPress={() => router.push('/cart')} style={{ flex: 1 }} />
          </>
        ) : (
          <>
            <PickQty value={qty} max={maxQty} onChange={setQty} />
            <Button
              title={out ? 'Out of stock' : `Add to cart · ${rupees((variant?.price || 0) * qty)}`}
              disabled={out}
              onPress={add}
              style={{ flex: 1 }}
            />
          </>
        )}
      </Footer>
    </Screen>
  );
}

// ---- small pieces ------------------------------------------------------------------------
function TopBar({ top, wished, onWish, onShare }) {
  return (
    <View style={[styles.topBar, { top }]}>
      <IconButton name="arrow-back" onPress={() => router.back()} label="Back" />
      <Row gap={10}>
        <IconButton name="share-social-outline" onPress={onShare} label="Share" />
        <IconButton name={wished ? 'heart' : 'heart-outline'} color={wished ? colors.red : colors.text} onPress={onWish} label="Wishlist" />
      </Row>
    </View>
  );
}

function Fact({ icon, label, value }) {
  return (
    <View style={styles.fact}>
      <View style={styles.factIcon}><Ionicons name={icon} size={20} color={colors.primary} /></View>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

// Outlined quantity selector used before the item is in the cart.
function PickQty({ value, max, onChange }) {
  return (
    <View style={styles.pick}>
      <Pressable hitSlop={8} disabled={value <= 1} onPress={() => onChange(value - 1)} style={[styles.pickBtn, value <= 1 && { opacity: 0.35 }]} accessibilityLabel="Decrease quantity">
        <Ionicons name="remove" size={18} color={colors.text} />
      </Pressable>
      <Text style={styles.pickQty}>{value}</Text>
      <Pressable hitSlop={8} disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))} style={[styles.pickBtn, value >= max && { opacity: 0.35 }]} accessibilityLabel="Increase quantity">
        <Ionicons name="add" size={18} color={colors.primary} />
      </Pressable>
    </View>
  );
}

// ---- styles ------------------------------------------------------------------------------
const styles = StyleSheet.create({
  gallery: { backgroundColor: colors.soft },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  dots: { position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#CBD5CD' },
  dotOn: { width: 18, backgroundColor: colors.primary },
  ribbon: { position: 'absolute', left: 16, bottom: 0, backgroundColor: colors.deep, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 7, alignItems: 'center', borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  ribbonPct: { color: '#fff', fontSize: 14, fontWeight: '900', lineHeight: 16 },
  ribbonOff: { color: '#fff', fontSize: 9, fontWeight: '800', lineHeight: 10, letterSpacing: 0.5 },

  block: { paddingHorizontal: 16, paddingVertical: 16 },
  gap: { height: 8, backgroundColor: colors.soft },
  title: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 12, letterSpacing: -0.2 },

  catChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.soft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catChipText: { fontSize: 11, fontWeight: '700', color: colors.muted },
  name: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 8, letterSpacing: -0.4 },
  short: { fontSize: 13.5, color: colors.muted, marginTop: 4, lineHeight: 19 },
  ratingPill: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.primary, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  ratingText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  ratingCount: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '600' },
  eta: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  etaText: { fontSize: 11, fontWeight: '800', color: colors.deep },

  price: { fontSize: 26, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  mrp: { fontSize: 15, color: colors.faint, textDecorationLine: 'line-through' },
  saveChip: { backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  saveText: { fontSize: 12, fontWeight: '800', color: colors.primaryDark },
  low: { fontSize: 12, fontWeight: '800', color: colors.red, marginTop: 6 },

  variants: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  variant: { minWidth: '47%', flexGrow: 1, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, backgroundColor: '#fff', padding: 12, gap: 2 },
  variantOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  variantCheck: { position: 'absolute', top: 8, right: 8 },
  variantLabel: { fontSize: 14, fontWeight: '800', color: colors.text },
  variantPrice: { fontSize: 15, fontWeight: '800', color: colors.text },
  variantMrp: { fontSize: 12, color: colors.faint, textDecorationLine: 'line-through' },
  variantNote: { fontSize: 11, fontWeight: '700', color: colors.primaryDark, marginTop: 2 },

  offer: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.accentSoft, borderRadius: radius.md, padding: 12, marginTop: 14, borderWidth: 1, borderColor: '#F6DFA4', borderStyle: 'dashed' },

  facts: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, alignItems: 'center', backgroundColor: colors.soft, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 6 },
  factIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  factLabel: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  factValue: { fontSize: 12.5, fontWeight: '800', color: colors.text, textAlign: 'center', marginTop: 2 },

  table: { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  tRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.line },
  tKey: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  tVal: { flex: 1, textAlign: 'right', fontSize: 13, color: colors.text, fontWeight: '700' },
  tag: { backgroundColor: colors.soft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  tagText: { fontSize: 12, fontWeight: '600', color: colors.muted },

  about: { fontSize: 14, color: colors.muted, lineHeight: 21 },
  review: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: colors.line, marginTop: 4 },

  pick: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 104, height: 52, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, backgroundColor: '#fff', paddingHorizontal: 4 },
  pickBtn: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  pickQty: { fontSize: 16, fontWeight: '800', color: colors.text },
});