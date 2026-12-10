import { AuditLog } from '../../models/index.js';
import { queues } from '../../queues/index.js';
import { getIO } from '../../sockets/index.js';
import { logger } from '../../config/logger.js';
import { ApiError } from '../../utils/ApiError.js';

export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const pick = (body = {}, fields) => Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

// Branch access. Empty user.stores = all branches
export const myStores = (req) => (req.user.stores || []).map(String);
export function assertStore(req, storeId) {
  const mine = myStores(req);
  if (mine.length && !mine.includes(String(storeId?._id || storeId))) throw new ApiError(403, 'No access to this branch');
}
export function assertGlobal(req) {
  if (myStores(req).length) throw new ApiError(403, 'Only all-branch admin allowed');
}
export const globalOnly = (req, res, next) => { assertGlobal(req); next(); };
export function storeFilter(req, field = 'store') {
  const mine = myStores(req);
  const wanted = req.query.store;
  if (wanted) { assertStore(req, wanted); return { [field]: wanted }; }
  return mine.length ? { [field]: { $in: req.user.stores } } : {};
}
export const isSuper = (user) => Boolean(user.role?.permissions?.includes('*'));

export function dateRange(query, field = 'createdAt') {
  const range = {};
  if (query.from) range.$gte = new Date(`${query.from}T00:00:00+05:30`);
  if (query.to) range.$lte = new Date(`${query.to}T23:59:59.999+05:30`);
  if (Object.values(range).some((d) => Number.isNaN(d.getTime()))) throw new ApiError(400, 'Invalid date');
  return Object.keys(range).length ? { [field]: range } : {};
}

// Side effects never fail the request
export async function audit(req, action, doc, changes) {
  await AuditLog.create({ by: req.user._id, action, entity: doc?.constructor?.modelName, entityId: doc?._id, changes })
    .catch((err) => logger.error({ err }, 'Audit failed'));
}

export function emit(room, event, payload) {
  try { getIO().to(room).emit(event, payload); } catch (err) { logger.error({ err }, 'Emit failed'); }
}

// opts: { type, link, image, alert, data }. `alert` = driver "new delivery" ring (high priority, data-only on Android)
// Only enqueues: the notification worker writes the inbox rows, looks up devices and sends the push
// (workers/notification.worker.js). Driver alerts jump the queue (priority 1).
export async function notify(userIds, app, title, body, order, opts = {}) {
  try {
    if (!userIds?.length) return;
    const { type = order ? 'order' : 'general', link, image, alert, data } = opts;
    await queues.notification.add('notify', {
      userIds: userIds.map(String), app, title, body, order: order ? String(order) : undefined,
      type, link, image, alert: Boolean(alert), data,
    }, { priority: alert ? 1 : 5, removeOnComplete: 1000, removeOnFail: 2000 });
  } catch (err) {
    logger.error({ err }, 'Notify failed');
  }
}
