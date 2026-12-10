import { User } from '../models/index.js';
import { checkAccess } from '../utils/session.js';
import { ApiError } from '../utils/ApiError.js';

export async function auth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new ApiError(401, 'Unauthorized');
  let decoded;
  try { decoded = await checkAccess(token); } catch { throw new ApiError(401, 'Invalid or expired token'); }
  const user = await User.findById(decoded.sub).populate('role');
  if (!user?.isActive) throw new ApiError(401, 'Account not active');
  req.user = user;
  req.sid = decoded.sid;
  next();
}

// allow('staff'), allow('driver'), allow('customer')
export const allow = (...types) => (req, res, next) => {
  if (!types.includes(req.user?.type)) throw new ApiError(403, 'Forbidden');
  next();
};

// can('orders.assign'); role permission '*' = super admin
export const can = (permission) => (req, res, next) => {
  const list = req.user?.role?.permissions || [];
  if (req.user?.type !== 'staff' || !(list.includes('*') || list.includes(permission))) throw new ApiError(403, 'Forbidden');
  next();
};

// Sets req.user when a valid token is sent, never blocks
export async function optionalAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme === 'Bearer' && token) {
    try {
      const decoded = await checkAccess(token);
      const user = await User.findById(decoded.sub);
      if (user?.isActive) req.user = user;
    } catch { /* guest */ }
  }
  next();
}
