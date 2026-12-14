import { Category, Product, ProductVariant } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { SYNONYMS, normalize } from '../../services/search.js';

const categoryBase = crud(Category, {
  fields: ['name', 'parent', 'image', 'sortOrder', 'isActive', 'seo'],
  search: ['name'],
  filters: ['parent', 'isActive'],
  sort: 'sortOrder name',
  slugFrom: 'name',
  beforeSave: async (doc) => {
    // Walk up the tree to block loops
    let parent = doc.parent;
    for (let depth = 0; parent; depth++) {
      if (String(parent) === doc.id || depth > 20) throw new ApiError(422, 'Invalid parent category');
      parent = (await Category.findById(parent).select('parent'))?.parent;
    }
  },
  beforeRemove: async (doc) => {
    const [hasChildren, hasProducts] = await Promise.all([
      Category.exists({ parent: doc._id, isActive: true }),
      Product.exists({ $or: [{ category: doc._id }, { subCategory: doc._id }], isActive: true }),
    ]);
    if (hasChildren || hasProducts) {
      throw new ApiError(409, 'Category has active children or products');
    }
  },
});

export const categories = {
  ...categoryBase,
  tree: async (req, res) => {
    const rows = await Category.find().sort('sortOrder name').lean();
    const build = (parent) =>
      rows
        .filter((r) => String(r.parent || '') === parent)
        .map((r) => ({ ...r, children: build(String(r._id)) }));
    ok(res, build(''));
  },
};

const productBase = crud(Product, {
  fields: [
    'name',
    'sku',
    'category',
    'subCategory',
    'vendor',
    'shortDescription',
    'description',
    'images',
    'tags',
    'badges',
    'origin',
    'shelfLife',
    'storageTip',
    'isOrganic',
    'isPerishable',
    'returnable',
    'badge',
    'isFeatured',
    'sortOrder',
    'maxOrderQty',
    'attributes',
    'hsnCode',
    'taxPercent',
    'isActive',
    'seo',
  ],
  search: ['name', 'slug', 'sku', 'tags', 'shortDescription', 'origin'],
  filters: ['category', 'subCategory', 'vendor', 'isFeatured', 'isOrganic', 'isPerishable', 'isActive'],
  populate: 'category subCategory vendor',
  sort: 'sortOrder name',
  slugFrom: 'name',
});

export const products = {
  ...productBase,
  // Tag suggestions: tags already in use + Hindi / Hinglish names for the product
  tags: async (req, res) => {
    const used = await Product.distinct('tags');
    const name = normalize(req.query.name || '');
    const words = name.split(' ');
    const names = SYNONYMS.filter((g) => g.some((t) => (t.includes(' ') ? name.includes(t) : words.includes(t)))).flat();
    ok(res, { used: used.filter(Boolean).sort(), names: names.map((t) => t.toLowerCase()) });
  },
  get: async (req, res) => {
    const product = await Product.findById(req.params.id)
      .populate('category subCategory vendor')
      .lean();
    if (!product) throw new ApiError(404, 'Product not found');
    ok(res, { ...product, variants: await ProductVariant.find({ product: product._id }).select('+vendorPacks').lean() });
  },
};

export const variants = crud(ProductVariant, {
  fields: ['product', 'label', 'sku', 'unit', 'quantity', 'isActive', 'vendorPacks'],
  search: ['sku', 'label'],
  filters: ['product', 'isActive'],
  populate: 'product',
  beforeSave: async (doc) => {
    if (!(await Product.exists({ _id: doc.product }))) throw new ApiError(422, 'Product not found');
  },
});