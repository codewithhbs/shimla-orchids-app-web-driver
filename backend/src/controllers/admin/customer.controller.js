import { z } from 'zod';
import { User, Address, Order, Cart, LocationConsent } from '../../models/index.js';
import { revokeAll } from '../../utils/session.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { audit, escapeRegex } from './_helpers.js';

export async function list(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = { type: 'customer' };
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    query.$or = [{ name: rx }, { mobile: rx }];
  }
  const [items, total] = await Promise.all([
    User.find(query).sort('-createdAt').skip(skip).limit(limit).lean(), User.countDocuments(query),
  ]);
  ok(res, items, 200, { page, limit, total });
}

const find = async (id) => {
  const user = await User.findOne({ _id: id, type: 'customer' });
  if (!user) throw new ApiError(404, 'Customer not found');
  return user;
};

export async function get(req, res) {
  const user = await find(req.params.id);
  const [addresses, orders, cart, locationConsents] = await Promise.all([
    Address.find({ user: user._id }).lean(),
    Order.find({ user: user._id }).sort('-createdAt').limit(20).lean(),
    Cart.findOne({ user: user._id }).populate('items.variant').lean(),
    LocationConsent.find({ user: user._id }).sort('-updatedAt').select('-history').lean(),
  ]);
  ok(res, { user, addresses, orders, cart, locationConsents });
}

export async function setStatus(req, res) {
  const user = await find(req.params.id);
  user.isActive = req.valid.body.isActive;
  await user.save();
  if (!user.isActive) await revokeAll(user._id);
  await audit(req, 'customer.status', user, req.valid.body);
  ok(res, user);
}

export const updateSchema = z.object({ name: z.string().trim().max(80), email: z.email(), gender: z.string().max(20), dob: z.coerce.date() }).partial();

export async function update(req, res) {
  const user = await find(req.params.id);
  user.set(req.valid.body);
  await user.save();
  await audit(req, 'customer.update', user, req.valid.body);
  ok(res, user);
}
