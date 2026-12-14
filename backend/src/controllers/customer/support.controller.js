import { z } from 'zod';
import { SupportTicket, Order, Notification } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { emit } from '../admin/_helpers.js';
import { buildMessage } from '../shared/ticket.js';

const text = z.string().trim().min(1).max(2000);
export const schemas = {
  create: z.object({ subject: z.string().trim().min(3).max(150), message: text, order: z.string().regex(/^[a-f\d]{24}$/i).optional() }),
  reply: z.object({ text: z.string().trim().max(2000).optional(), replyTo: z.string().regex(/^[a-f\d]{24}$/i).optional() }),
};

async function find(req) {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, user: req.user._id });
  if (!ticket) throw new ApiError(404, 'Ticket not found');
  return ticket;
}

export const list = async (req, res) => ok(res, await SupportTicket.find({ user: req.user._id }).sort('-updatedAt').limit(50).lean());
export const get = async (req, res) => ok(res, await find(req));

export async function create(req, res) {
  const { subject, message, order } = req.valid.body;
  if (order && !(await Order.exists({ _id: order, user: req.user._id }))) throw new ApiError(404, 'Order not found');
  const ticket = await SupportTicket.create({ user: req.user._id, order, subject, messages: [{ sender: req.user._id, text: message }] });
  emit('admins:all', 'ticket:new', { id: ticket.id });
  ok(res, ticket, 201);
}

export async function reply(req, res) {
  const ticket = await find(req);
  if (ticket.status === 'closed') throw new ApiError(409, 'Ticket is closed');
  ticket.messages.push(await buildMessage(ticket, req));
  ticket.status = 'open';
  await ticket.save();
  emit('admins:all', 'ticket:reply', { id: ticket.id });
  ok(res, ticket);
}

export async function notifications(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = { user: req.user._id };
  const [items, total, unread] = await Promise.all([
    Notification.find(query).sort('-createdAt').skip(skip).limit(limit).lean(), Notification.countDocuments(query),
    Notification.countDocuments({ ...query, readAt: null }),
  ]);
  ok(res, items, 200, { page, limit, total, unread });
}

export async function removeNotification(req, res) {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Not found');
  await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
  ok(res, { deleted: true });
}

export async function readAll(req, res) {
  await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
  ok(res, { read: true });
}
