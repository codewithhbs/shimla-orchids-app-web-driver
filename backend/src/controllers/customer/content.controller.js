import { Page, Blog, SeoMeta, Setting, Faq, Menu, Redirect } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';

const need = (doc) => { if (!doc) throw new ApiError(404, 'Not found'); return doc; };
const live = { status: 'published' };

export const page = async (req, res) => ok(res, need(await Page.findOne({ ...live, slug: String(req.params.slug) }).select('-updatedBy').lean()));

export async function blogs(req, res) {
  const { page: p, limit, skip } = paginate(req.query);
  const [items, total] = await Promise.all([
    Blog.find(live).sort('-publishedAt').skip(skip).limit(limit).select('-content -author').populate('category').lean(), Blog.countDocuments(live),
  ]);
  ok(res, items, 200, { page: p, limit, total });
}

export const blog = async (req, res) => ok(res, need(await Blog.findOneAndUpdate({ ...live, slug: String(req.params.slug) }, { $inc: { views: 1 } }, { returnDocument: 'after' }).select('-author').populate('category products').lean()));
export const faqs = async (req, res) => ok(res, await Faq.find({ isActive: true }).sort('sortOrder').lean());
export const menus = async (req, res) => ok(res, await Menu.find().lean());
export const seo = async (req, res) => ok(res, await SeoMeta.findOne({ path: String(req.query.path || '/') }).lean());
export const redirects = async (req, res) => ok(res, await Redirect.find({ isActive: true }).select('from to code').lean());

export async function settings(req, res) {
  const rows = await Setting.find({ isPublic: true, store: { $in: [req.query.store ? String(req.query.store) : null, null] } }).lean();
  rows.sort((a, b) => Number(Boolean(a.store)) - Number(Boolean(b.store)));
  ok(res, Object.fromEntries(rows.map((r) => [r.key, r.value])));
}
