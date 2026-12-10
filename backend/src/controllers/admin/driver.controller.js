import mongoose from 'mongoose';
import { z } from 'zod';
import { User, DriverProfile, Delivery, DriverEarning, Store } from '../../models/index.js';
import { revokeAll } from '../../utils/session.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { audit, pick, storeFilter, assertStore, dateRange } from './_helpers.js';

const PROFILE = ['store', 'vehicleType', 'vehicleNumber', 'licenseNumber', 'documents', 'isVerified'];

export const createSchema = z.looseObject({ mobile: z.string().regex(/^[6-9]\d{9}$/), name: z.string().optional() });

async function find(req) {
  const profile = await DriverProfile.findOne({ user: req.params.id }).populate('user store');
  if (!profile) throw new ApiError(404, 'Driver not found');
  assertStore(req, profile.store);
  return profile;
}

export async function list(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = storeFilter(req);
  for (const f of ['isOnline', 'isVerified']) if (req.query[f]) query[f] = req.query[f] === 'true';
  const [items, total] = await Promise.all([
    DriverProfile.find(query).sort('-createdAt').skip(skip).limit(limit).populate('user store').lean(),
    DriverProfile.countDocuments(query),
  ]);
  ok(res, items, 200, { page, limit, total });
}

export const get = async (req, res) => ok(res, await find(req));

// Drivers are registered only by admin
export async function create(req, res) {
  const store = req.body.store || (await Store.findOne({ isDefault: true }))?._id;
  if (!store) throw new ApiError(400, 'No store found');
  assertStore(req, store);
  let user;
  let profile;
  await mongoose.connection.transaction(async (session) => {
    [user] = await User.create([{ mobile: req.body.mobile, name: req.body.name, type: 'driver', createdBy: req.user._id }], { session });
    [profile] = await DriverProfile.create([{ ...pick(req.body, PROFILE), store, user: user._id, createdBy: req.user._id }], { session });
  });
  await audit(req, 'driver.create', profile);
  ok(res, { user, profile }, 201);
}

export async function update(req, res) {
  const profile = await find(req);
  const data = pick(req.body, PROFILE);
  if (data.store !== undefined) assertStore(req, data.store);
  const user = await User.findById(req.params.id);
  Object.assign(user, pick(req.body, ['mobile', 'name', 'email', 'isActive']));
  if (req.body.isActive === false) data.isOnline = false;
  profile.set(data);
  await mongoose.connection.transaction(async (session) => {
    await user.save({ session });
    await profile.save({ session });
  });
  if (!user.isActive) await revokeAll(user._id);
  await audit(req, 'driver.update', profile, req.body);
  ok(res, { user, profile });
}

export async function remove(req, res) {
  const profile = await find(req);
  if (await Delivery.exists({ driver: req.params.id, status: { $in: ['assigned', 'accepted', 'picked_up', 'arrived'] } })) {
    throw new ApiError(409, 'Driver has active deliveries');
  }
  await User.updateOne({ _id: req.params.id }, { isActive: false });
  await DriverProfile.updateOne({ _id: profile._id }, { isOnline: false });
  await revokeAll(req.params.id);
  await audit(req, 'driver.disable', profile);
  ok(res, { id: req.params.id });
}

export async function deliveries(req, res) {
  await find(req);
  ok(res, await Delivery.find({ driver: req.params.id, ...dateRange(req.query) }).sort('-createdAt').limit(100).populate('order').lean());
}

export async function earnings(req, res) {
  await find(req);
  const items = await DriverEarning.find({ driver: req.params.id, ...dateRange(req.query) }).sort('-createdAt').lean();
  const pending = items.filter((e) => e.status === 'pending').reduce((sum, e) => sum + e.amount, 0);
  ok(res, { pending, items });
}

export const payoutSchema = z.object({ ids: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1) });

export async function payEarnings(req, res) {
  const profile = await find(req);
  const result = await DriverEarning.updateMany(
    { _id: { $in: req.valid.body.ids }, driver: req.params.id, status: 'pending' },
    { status: 'paid', paidAt: new Date() },
  );
  await audit(req, 'driver.payout', profile, req.valid.body);
  ok(res, { paid: result.modifiedCount });
}
