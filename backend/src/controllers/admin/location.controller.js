import mongoose from 'mongoose';
import { Store, ServiceArea, DeliverySlot } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { assertGlobal, audit } from './_helpers.js';

const storeBase = crud(Store, {
  fields: ['name', 'code', 'vendor', 'type', 'mobile', 'manager', 'openTime', 'closeTime', 'address', 'location', 'isActive'],
  search: ['name', 'code'], filters: ['type', 'isActive'], populate: 'vendor manager',
  beforeSave: (doc) => { if (doc.isDefault && !doc.isActive) throw new ApiError(409, 'Default store cannot be disabled'); },
  beforeRemove: (doc) => { if (doc.isDefault) throw new ApiError(409, 'Default store cannot be removed'); },
});

export const stores = {
  ...storeBase,
  create: (req, res) => { assertGlobal(req); return storeBase.create(req, res); },
  remove: (req, res) => { assertGlobal(req); return storeBase.remove(req, res); },
  list: async (req, res) => {
    const mine = req.user.stores || [];
    ok(res, await Store.find(mine.length ? { _id: { $in: mine } } : {}).sort('name').populate('vendor manager').lean());
  },
  get: async (req, res) => { checkOwn(req); return storeBase.get(req, res); },
  update: async (req, res) => { checkOwn(req); return storeBase.update(req, res); },
  setDefault: async (req, res) => {
    assertGlobal(req);
    const store = await Store.findOne({ _id: req.params.id, isActive: true });
    if (!store) throw new ApiError(404, 'Active store not found');
    await mongoose.connection.transaction(async (session) => {
      await Store.updateMany({ isDefault: true }, { isDefault: false }, { session });
      await Store.updateOne({ _id: store._id }, { isDefault: true }, { session });
    });
    await audit(req, 'store.default', store);
    ok(res, { id: store._id });
  },
};

function checkOwn(req) {
  const mine = (req.user.stores || []).map(String);
  if (mine.length && !mine.includes(req.params.id)) throw new ApiError(403, 'No access to this branch');
}

export const serviceAreas = crud(ServiceArea, {
  fields: ['store', 'name', 'pincodes', 'polygon', 'deliveryCharge', 'freeDeliveryAbove', 'minOrder', 'isActive'],
  search: ['name', 'pincodes'], filters: ['isActive'], populate: 'store', scoped: true,
  // One area cannot belong to two branches
  beforeSave: async (doc) => {
    if (!doc.isActive) return;
    const other = { _id: { $ne: doc._id }, store: { $ne: doc.store }, isActive: true };
    if (doc.pincodes?.length && (await ServiceArea.exists({ ...other, pincodes: { $in: doc.pincodes } }))) {
      throw new ApiError(409, 'PIN code already assigned to another branch');
    }
    if (doc.polygon?.coordinates && (await ServiceArea.exists({ ...other, polygon: { $geoIntersects: { $geometry: doc.polygon.toObject() } } }))) {
      throw new ApiError(409, 'Area overlaps another branch');
    }
  },
});

export const slots = crud(DeliverySlot, {
  fields: ['store', 'date', 'start', 'end', 'capacity', 'isActive'], filters: ['date', 'isActive'], sort: 'date start', scoped: true, populate: 'store',
  beforeSave: (doc) => {
    if (!(doc.start < doc.end)) throw new ApiError(422, 'End must be after start');
    if (doc.capacity < doc.booked) throw new ApiError(422, 'Capacity is below booked orders');
  },
});
