import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { audit, pick, slugify, escapeRegex, storeFilter, assertStore, myStores } from './_helpers.js';

export function crud(Model, options) {
  const { fields, search = [], filters = [], sort = '-createdAt', populate = '', scoped = false, slugFrom, beforeSave, beforeRemove, onCreate } = options;
  const find = async (req) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) throw new ApiError(404, `${Model.modelName} not found`);
    if (scoped && myStores(req).length) assertStore(req, doc.store);
    return doc;
  };

  const save = async (req, doc, data) => {
    if (scoped && myStores(req).length) assertStore(req, data.store !== undefined ? data.store : doc.store);
    doc.set(data);
    if (slugFrom) {
      if (data.slug) doc.slug = slugify(data.slug);
      else if (!doc.slug) doc.slug = slugify(doc[slugFrom] || '');
    }
    if (beforeSave) await beforeSave(doc, req);
    await doc.save();
  };

  return {
    list: async (req, res) => {
      const { page, limit, skip } = paginate(req.query);
      const query = scoped ? storeFilter(req) : {};
      for (const key of filters) if (req.query[key] !== undefined && req.query[key] !== '') query[key] = String(req.query[key]);
      if (req.query.q && search.length) {
        const rx = new RegExp(escapeRegex(req.query.q), 'i');
        query.$or = search.map((f) => ({ [f]: rx }));
      }
      const [items, total] = await Promise.all([
        Model.find(query).sort(sort).skip(skip).limit(limit).populate(populate).lean(),
        Model.countDocuments(query),
      ]);
      ok(res, items, 200, { page, limit, total });
    },
    get: async (req, res) => {
      const doc = await find(req);
      if (populate) await doc.populate(populate);
      ok(res, doc);
    },
    create: async (req, res) => {
      const doc = new Model();
      if (onCreate) onCreate(doc, req);
      await save(req, doc, pick(req.body, fields));
      await audit(req, 'create', doc);
      ok(res, doc, 201);
    },
    update: async (req, res) => {
      const doc = await find(req);
      const data = pick(req.body, fields);
      await save(req, doc, data);
      await audit(req, 'update', doc, data);
      ok(res, doc);
    },
    // Soft delete when the model has isActive
    remove: async (req, res) => {
      const doc = await find(req);
      if (beforeRemove) await beforeRemove(doc, req);
      if (Model.schema.path('isActive')) { doc.isActive = false; await doc.save(); }
      else await doc.deleteOne();
      await audit(req, 'delete', doc);
      ok(res, { id: doc._id });
    },
  };
}
