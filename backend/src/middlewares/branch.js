import { ApiError } from '../utils/ApiError.js';

// Sets req.storeFilter. Empty user.stores = all branches
export function branchScope(req, res, next) {
  const allowed = (req.user.stores || []).map(String);
  const wanted = req.query.store || req.body?.store;
  if (wanted && allowed.length && !allowed.includes(String(wanted))) throw new ApiError(403, 'No access to this branch');
  req.storeFilter = wanted ? { store: wanted } : allowed.length ? { store: { $in: allowed } } : {};
  next();
}
