import sanitizeHtml from 'sanitize-html';
import { z } from 'zod';
import { Page, Blog, BlogCategory, SeoMeta, Redirect, Setting, Faq, Menu } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit, assertStore, assertGlobal, myStores } from './_helpers.js';

const clean = (html) => sanitizeHtml(html || '', {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2']),
  allowedAttributes: { ...sanitizeHtml.defaults.allowedAttributes, img: ['src', 'alt', 'width', 'height'] },
});
const publish = (doc) => {
  if (doc.isModified('content')) doc.content = clean(doc.content);
  if (doc.status === 'published' && !doc.publishedAt) doc.publishedAt = new Date();
};

export const pages = crud(Page, {
  fields: ['title', 'content', 'sections', 'status', 'showInFooter', 'seo'], search: ['title', 'slug'], filters: ['status'], slugFrom: 'title',
  beforeSave: (doc, req) => { publish(doc); doc.updatedBy = req.user._id; },
});
export const blogs = crud(Blog, {
  fields: ['title', 'excerpt', 'content', 'coverImage', 'category', 'tags', 'products', 'status', 'seo'],
  search: ['title', 'slug', 'tags'], filters: ['status', 'category'], populate: 'category author', slugFrom: 'title',
  onCreate: (doc, req) => { doc.author = req.user._id; }, beforeSave: publish,
});
export const blogCategories = crud(BlogCategory, { fields: ['name', 'isActive', 'seo'], search: ['name'], slugFrom: 'name' });
export const seoMeta = crud(SeoMeta, { fields: ['path', 'seo'], search: ['path'] });
export const redirects = crud(Redirect, {
  fields: ['from', 'to', 'code', 'isActive'], search: ['from', 'to'],
  beforeSave: (doc) => {
    if (!doc.from?.startsWith('/') || doc.from === doc.to) throw new ApiError(422, 'Invalid redirect');
  },
});
export const faqs = crud(Faq, { fields: ['question', 'answer', 'group', 'sortOrder', 'isActive'], search: ['question'], filters: ['group'], sort: 'sortOrder' });
export const menus = crud(Menu, { fields: ['location', 'items'], sort: 'location' });

export const settingSchema = z.object({
  key: z.string().regex(/^[a-z0-9_.]+$/),
  group: z.enum(['general', 'contact', 'social', 'seo', 'order', 'delivery', 'payment', 'app']),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.any()), z.record(z.string(), z.any())]),
  store: z.string().regex(/^[a-f\d]{24}$/i).nullable().default(null),
  isPublic: z.boolean().default(false),
});

export const settings = {
  list: async (req, res) => {
    const query = {};
    if (req.query.group) query.group = String(req.query.group);
    if (req.query.store) { assertStore(req, req.query.store); query.store = req.query.store; }
    else if (myStores(req).length) query.store = { $in: [null, ...req.user.stores] };
    ok(res, await Setting.find(query).sort('group key').lean());
  },
  save: async (req, res) => {
    const { key, store, ...data } = req.valid.body;
    if (store) assertStore(req, store); else assertGlobal(req);
    const doc = await Setting.findOneAndUpdate(
      { key, store }, { ...data, updatedBy: req.user._id }, { upsert: true, returnDocument: 'after', runValidators: true },
    );
    await audit(req, 'setting.save', doc, req.valid.body);
    ok(res, doc);
  },
  remove: async (req, res) => {
    const doc = await Setting.findById(req.params.id);
    if (!doc) throw new ApiError(404, 'Setting not found');
    if (doc.store) assertStore(req, doc.store); else assertGlobal(req);
    await doc.deleteOne();
    await audit(req, 'setting.delete', doc);
    ok(res, { id: doc._id });
  },
};
