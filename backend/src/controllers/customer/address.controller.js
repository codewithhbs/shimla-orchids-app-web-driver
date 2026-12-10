import { z } from 'zod';
import { Address } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { resolveArea } from '../shared/checkout.js';

const body = z.object({
  label: z.string().max(30).optional(), name: z.string().max(80), mobile: z.string().regex(/^[6-9]\d{9}$/),
  line1: z.string().min(3).max(300), landmark: z.string().max(150).optional(), city: z.string().max(60), state: z.string().max(60),
  pincode: z.string().regex(/^\d{6}$/), lat: z.number().min(-85).max(85).optional(), lng: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().optional(),
});
export const schemas = { create: body, update: body.partial() };

async function find(req) {
  const doc = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!doc) throw new ApiError(404, 'Address not found');
  return doc;
}

async function save(req, doc) {
  const { lat, lng, ...data } = req.valid.body;
  doc.set(data);
  if (lat !== undefined && lng !== undefined) doc.location = { type: 'Point', coordinates: [lng, lat] };
  doc.serviceArea = (await resolveArea(doc))?._id ?? null;
  await doc.save();
  if (data.isDefault) await Address.updateMany({ user: req.user._id, _id: { $ne: doc._id } }, { isDefault: false });
  return doc;
}

export const list = async (req, res) => ok(res, await Address.find({ user: req.user._id }).sort('-isDefault -createdAt').lean());
export const create = async (req, res) => {
  if ((await Address.countDocuments({ user: req.user._id })) >= 20) throw new ApiError(409, 'Address limit reached');
  ok(res, await save(req, new Address({ user: req.user._id })), 201);
};
export const update = async (req, res) => ok(res, await save(req, await find(req)));
export const remove = async (req, res) => { const doc = await find(req); await doc.deleteOne(); ok(res, { id: doc._id }); };
