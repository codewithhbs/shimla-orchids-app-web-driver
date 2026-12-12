import { Store, Category, Product, ProductVariant, Inventory, Banner, DeliverySlot, Review,HeroBanner } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { resolveArea } from '../shared/checkout.js';
import { place } from '../shared/maps.controller.js';
import { Order } from '../../models/index.js';
import { searchProductIds } from '../../services/productIndex.js';

// ?store= , ?pincode= , else default store
export async function pickStore(req) {
  if (req.query.store) {
    const s = await Store.findOne({ _id: String(req.query.store), isActive: true });
    if (!s) throw new ApiError(404, 'Store not found');
    return s._id;
  }
  if (req.query.pincode) {
    const area = await resolveArea({ pincode: req.query.pincode });
    if (!area) throw new ApiError(422, 'Area not serviceable');
    return area.store._id;
  }
  const s = await Store.findOne({ isDefault: true, isActive: true });
  if (!s) throw new ApiError(404, 'No store available');
  return s._id;
}

export async function serviceability(req, res) {
  const { pincode, lat, lng } = req.query;
  const location = lat && lng ? { coordinates: [Number(lng), Number(lat)] } : undefined;
  if (location && !location.coordinates.every(Number.isFinite)) throw new ApiError(422, 'Invalid location');
  const area = await resolveArea({ pincode, location });
  ok(res, area ? { serviceable: true, store: { id: area.store._id, name: area.store.name }, deliveryCharge: area.deliveryCharge, freeDeliveryAbove: area.freeDeliveryAbove, minOrder: area.minOrder } : { serviceable: false });
}

export async function categories(req, res) {
  const rows = await Category.find({ isActive: true }).sort('sortOrder name').lean();
  const build = (parent) => rows.filter((r) => String(r.parent || '') === parent).map((r) => ({ ...r, children: build(String(r._id)) }));
  ok(res, build(''));
}

async function descendants(root) {
  const ids = [String(root)];
  for (let i = 0; i < ids.length && ids.length < 500; i++) {
    for (const c of await Category.find({ parent: ids[i], isActive: true }).distinct('_id')) if (!ids.includes(String(c))) ids.push(String(c));
  }
  return ids;
}

export async function withVariants(products, storeId) {
  const variants = await ProductVariant.find({ product: { $in: products.map((p) => p._id) }, isActive: true }).lean();
  const stock = await Inventory.find({ store: storeId, variant: { $in: variants.map((v) => v._id) }, isAvailable: true }).lean();
  const byVariant = new Map(stock.map((s) => [String(s.variant), s]));
  return products.map((p) => ({
    ...p,
    variants: variants
      .filter((v) => String(v.product) === String(p._id) && byVariant.has(String(v._id)))
      .map((v) => { const s = byVariant.get(String(v._id)); return { ...v, mrp: s.mrp, price: s.price, available: Math.max(s.stock - s.reserved, 0) }; }),
  }));
}

export async function products(req, res) {
  const store = await pickStore(req);
  const { page, limit, skip } = paginate(req.query);
  // ?offers=1 → only items selling below MRP at this store (push / banner "Offers" link)
  const inv = { store, isAvailable: true, ...(req.query.offers && { $expr: { $lt: ['$price', '$mrp'] } }) };
  const stocked = await Inventory.find(inv).distinct('variant');
  const ids = await ProductVariant.find({ _id: { $in: stocked }, isActive: true }).distinct('product');
  const query = { _id: { $in: ids }, isActive: true };
  if (req.query.category) query.category = { $in: await descendants(String(req.query.category)) };
  if (req.query.ids) query._id = { $in: ids.filter((x) => String(req.query.ids).split(',').includes(String(x))) };

  let items;
  let total;
  const q = String(req.query.q || '').trim();
  if (q) {
    // Smart search: keep the relevance order
    const ranked = await searchProductIds(q);
    const allowed = new Set((await Product.find(query).distinct('_id')).map(String));
    const hits = ranked.filter((x) => allowed.has(x));
    total = hits.length;
    const pageIds = hits.slice(skip, skip + limit);
    const rows = await Product.find({ _id: { $in: pageIds } }).lean();
    const byId = new Map(rows.map((r) => [String(r._id), r]));
    items = pageIds.map((x) => byId.get(x)).filter(Boolean);
  } else {
    [items, total] = await Promise.all([
      Product.find(query).sort('name').skip(skip).limit(limit).lean(), Product.countDocuments(query),
    ]);
  }
  ok(res, await withVariants(items, store), 200, { page, limit, total, store });
}

export async function product(req, res) {
  const store = await pickStore(req);
  const item = await Product.findOne({ slug: String(req.params.slug), isActive: true }).populate('category').lean();
  if (!item) throw new ApiError(404, 'Product not found');
  const [full] = await withVariants([item], store);
  const reviews = await Review.find({ product: item._id }).sort('-createdAt').limit(20).populate('user', 'name').lean();
  ok(res, { ...full, reviews });
}


export async function home(req, res) {
  try {
    const store = await pickStore(req);
    const now = new Date();

    const [banners, categories] = await Promise.all([
      HeroBanner.find({
        isActive: true,
        // placement: 'hero_slider', // Note: schema field is `placement`, not `place`
        store: { $in: [store?._id || store, null] },
        $and: [
          { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
          { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
        ],
      })
        .populate('category', 'name slug')
        .populate('product', 'name slug')
        .populate('store', 'name slug')
        .sort({ sortOrder: 1 })
        .lean(),

      Category.find({
        isActive: true,
        parent: null,
      })
        .sort({ sortOrder: 1 })
        .lean(),
    ]);

    return ok(res, {
      store,
      banners,
      categories,
    });
  } catch (error) {
    console.error('Home API Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load homepage',
    });
  }
}

export async function slots(req, res) {
  const store = await pickStore(req);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const rows = await DeliverySlot.find({ store, isActive: true, date: { $gte: today } }).sort('date start').limit(100).lean();
  ok(res, rows.filter((s) => s.booked < s.capacity && new Date(`${s.date}T${s.end}:00+05:30`) > new Date()));
}

// Products in the given order that this store can show
async function inStore(ids, store, limit) {
  const variants = await ProductVariant.find({ product: { $in: ids }, isActive: true }).select('product').lean();
  const stocked = new Set((await Inventory.find({ store, isAvailable: true, variant: { $in: variants.map((v) => v._id) } }).distinct('variant')).map(String));
  const sellable = new Set(variants.filter((v) => stocked.has(String(v._id))).map((v) => String(v.product)));
  const wanted = ids.map(String).filter((x) => sellable.has(x)).slice(0, limit);
  const rows = await Product.find({ _id: { $in: wanted }, isActive: true }).lean();
  const byId = new Map(rows.map((r) => [String(r._id), r]));
  return withVariants(wanted.map((x) => byId.get(x)).filter(Boolean), store);
}

// Type-ahead: GET /search/suggest?q=
export async function suggest(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 80);
  if (q.length < 2) return ok(res, { products: [], tags: [] });
  const store = await pickStore(req);
  const items = await inStore((await searchProductIds(q)).slice(0, 40), store, 6);
  const tags = [...new Set(items.flatMap((p) => p.tags || []))].slice(0, 6);
  return ok(res, {
    products: items.map((p) => {
      const v = p.variants.find((x) => x.available) || p.variants[0];
      return { _id: p._id, name: p.name, slug: p.slug, image: p.images?.[0], price: v?.price, mrp: v?.mrp, label: v?.label };
    }),
    tags,
  });
}

// Products from the customer's past orders, latest first
export async function recentlyBought(req, res) {
  const store = await pickStore(req);
  const orders = await Order.find({ user: req.user._id, channel: { $ne: 'vendor' }, status: { $nin: ['pending_payment', 'payment_failed', 'cancelled'] } })
    .sort('-createdAt').limit(20).select('items.variant').lean();
  const variantIds = orders.flatMap((o) => o.items.map((i) => String(i.variant)));
  const variants = await ProductVariant.find({ _id: { $in: variantIds } }).select('product').lean();
  const productOf = new Map(variants.map((v) => [String(v._id), String(v.product)]));
  const ids = [...new Set(variantIds.map((v) => productOf.get(v)).filter(Boolean))];
  return ok(res, await inStore(ids, store, 12));
}
