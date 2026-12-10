import { User, Role } from '../../models/index.js';
import { revokeAll } from '../../utils/session.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit, pick, escapeRegex } from './_helpers.js';
import { paginate } from '../../utils/pagination.js';

export const roles = crud(Role, {
  fields: ['name', 'permissions'], search: ['name'],
  beforeRemove: async (role) => {
    if (await User.exists({ role: role._id })) throw new ApiError(409, 'Role is assigned to staff');
  },
});

const base = crud(User, { fields: ['mobile', 'name', 'email', 'role', 'stores', 'isActive'], search: ['name', 'mobile'], populate: 'role stores' });
const onlyStaff = async (req) => {
  const user = await User.findOne({ _id: req.params.id, type: 'staff' }).populate('role stores');
  if (!user) throw new ApiError(404, 'Staff not found');
  return user;
};

export const staff = {
  list: async (req, res) => {
    const { page, limit, skip } = paginate(req.query);
    const query = { type: 'staff' };
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      query.$or = [{ name: rx }, { mobile: rx }];
    }
    const [items, total] = await Promise.all([
      User.find(query).sort('-createdAt').skip(skip).limit(limit).populate('role stores').lean(), User.countDocuments(query),
    ]);
    ok(res, items, 200, { page, limit, total });
  },
  get: async (req, res) => ok(res, await onlyStaff(req)),
  create: async (req, res) => {
    const data = pick(req.body, ['mobile', 'name', 'email', 'role', 'stores']);
    if (!data.role) throw new ApiError(422, 'Role is required');
    const user = await User.create({ ...data, type: 'staff', createdBy: req.user._id });
    await audit(req, 'create', user);
    ok(res, user, 201);
  },
  update: async (req, res) => {
    const target = await onlyStaff(req);
    if (target.id === req.user.id && (req.body.isActive === false || req.body.role !== undefined || req.body.stores !== undefined)) {
      throw new ApiError(400, 'You cannot change your own access');
    }
    // Access changes force a fresh login
    if (['isActive', 'role', 'stores', 'mobile'].some((k) => req.body[k] !== undefined)) await revokeAll(target._id);
    return base.update(req, res);
  },
  remove: async (req, res) => {
    const target = await onlyStaff(req);
    if (target.id === req.user.id) throw new ApiError(400, 'You cannot remove yourself');
    await revokeAll(target._id);
    return base.remove(req, res);
  },
};
