import { Order, User, Inventory, DriverProfile, SupportTicket, AuditLog } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { crud } from './_crud.js';
import { storeFilter, dateRange } from './_helpers.js';

// aggregate() does not cast ids, so cast through the model
const match = (req, extra) => Order.find({ ...storeFilter(req), ...extra }).cast();
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const SOLD = { status: { $in: ['delivered', 'completed'] } };

export async function summary(req, res) {
  const day = { from: today(), to: today() };
  const [byStatus, revenue, unseen, lowStock, onlineDrivers, openTickets, customers] = await Promise.all([
    Order.aggregate([{ $match: match(req, dateRange(day)) }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([{ $match: match(req, { ...SOLD, ...dateRange(day) }) }, { $group: { _id: null, total: { $sum: '$total' }, orders: { $sum: 1 } } }]),
    Order.countDocuments({ ...storeFilter(req), status: 'placed', seenByAdminAt: null }),
    Inventory.countDocuments({ ...storeFilter(req), $expr: { $lte: ['$stock', '$lowStockAt'] } }),
    DriverProfile.countDocuments({ ...storeFilter(req), isOnline: true }),
    req.user.stores?.length ? null : SupportTicket.countDocuments({ status: { $ne: 'closed' } }),
    req.user.stores?.length ? null : User.countDocuments({ type: 'customer' }),
  ]);
  ok(res, { today: { byStatus, revenue: revenue[0]?.total || 0, delivered: revenue[0]?.orders || 0 }, unseen, lowStock, onlineDrivers, openTickets, customers });
}

export async function sales(req, res) {
  ok(res, await Order.aggregate([
    { $match: match(req, { ...SOLD, ...dateRange(req.query) }) },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, orders: { $sum: 1 }, total: { $sum: '$total' } } },
    { $sort: { _id: 1 } },
  ]));
}

export async function topProducts(req, res) {
  ok(res, await Order.aggregate([
    { $match: match(req, { ...SOLD, ...dateRange(req.query) }) },
    { $unwind: '$items' },
    { $group: { _id: '$items.variant', name: { $first: '$items.name' }, label: { $first: '$items.label' }, quantity: { $sum: '$items.quantity' }, total: { $sum: '$items.total' } } },
    { $sort: { quantity: -1 } }, { $limit: 20 },
  ]));
}

export const auditLogs = crud(AuditLog, { fields: [], filters: ['action', 'entity', 'by'], populate: 'by' }).list;
