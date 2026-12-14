import { z } from 'zod';
import { Coupon, Banner, Review, SupportTicket, Notification, User, Cart, Order ,HeroBanner} from '../../models/index.js';
import { getCartReminder, saveCartReminder, sendCartReminders } from '../../services/cartReminder.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit, notify, emit } from './_helpers.js';
import { queues } from '../../queues/index.js';
import { buildMessage } from '../shared/ticket.js';

export const coupons = crud(Coupon, {
  fields: ['code', 'type', 'value', 'maxDiscount', 'minOrder', 'categories', 'stores', 'usageLimit', 'perUserLimit', 'startsAt', 'endsAt', 'isActive', 'title', 'description', 'isPublic'],
  search: ['code'], filters: ['isActive', 'type'],
  beforeSave: (doc) => {
    if (doc.type === 'percent' && doc.value > 100) throw new ApiError(422, 'Percent cannot exceed 100');
    if (doc.type === 'flat' && !Number.isInteger(doc.value)) throw new ApiError(422, 'Flat value must be in paise');
    if (doc.startsAt && doc.endsAt && doc.startsAt >= doc.endsAt) throw new ApiError(422, 'Invalid dates');
  },
});

export const banners = crud(Banner, {
  fields: ['title', 'image', 'category', 'product', 'store', 'sortOrder', 'startsAt', 'endsAt', 'isActive'],
  search: ['title'], filters: ['isActive'], sort: 'sortOrder', scoped: true,
});

export const heroBanners = crud(HeroBanner, {
  fields: [
    'badgeText',
    'title',
    'colorTitle',
    'subtitle',
    'image',
    'mobileImage',
    'altText',
    'isImageOnly',
    'bgColor',
    'textColor',
    'accentColor',
    'linkType',
    'category',
    'product',
    'store',
    'btnText',
    'btnUrl',
    'placement',
    'sortOrder',
    'startsAt',
    'endsAt',
    'isActive',
  ],
  search: ['title', 'colorTitle', 'subtitle', 'badgeText'],
  filters: ['isActive', 'placement', 'linkType', 'isImageOnly', 'category', 'store'],
  sort: 'sortOrder',
  scoped: true,
});


export const reviews = crud(Review, { fields: [], filters: ['product', 'rating', 'user'], populate: 'user product order' });

const ticketBase = crud(SupportTicket, { fields: [], filters: ['status', 'user'], search: ['subject'], populate: 'user order messages.sender' });

export const schemas = {
  reply: z.object({ text: z.string().trim().max(2000).optional(), replyTo: z.string().regex(/^[a-f\d]{24}$/i).optional() }),
  ticketStatus: z.object({ status: z.enum(['open', 'in_progress', 'closed']) }),
  broadcast: z.object({
    title: z.string().trim().min(1).max(100),
    body: z.string().trim().min(1).max(500),
    app: z.enum(['customer', 'driver']).default('customer'),
    // In-app path opened on tap: /product/<slug>, /category/<id>, /products?offer=1, /coupons, /order/<id> ...
    link: z.string().trim().max(300).regex(/^\/[\w\-./?=&%[\]]*$/, 'Link must be an app path like /product/apple').optional().or(z.literal('').transform(() => undefined)),
    image: z.string().trim().url().max(500).optional().or(z.literal('').transform(() => undefined)),
  }),
};

async function findTicket(req) {
  const ticket = await SupportTicket.findById(req.params.id);
  if (!ticket) throw new ApiError(404, 'Ticket not found');
  return ticket;
}

export const tickets = {
  list: ticketBase.list,
  get: ticketBase.get,
  reply: async (req, res) => {
    const ticket = await findTicket(req);
    if (ticket.status === 'closed') throw new ApiError(409, 'Ticket is closed');
    ticket.messages.push(await buildMessage(ticket, req));
    ticket.status = 'in_progress';
    await ticket.save();
    emit(`user:${ticket.user}`, 'ticket:reply', { ticketId: ticket.id });
    await notify([ticket.user], 'customer', 'Support replied', ticket.subject, undefined, { type: 'support', link: `/support/${ticket.id}` });
    ok(res, ticket);
  },
  setStatus: async (req, res) => {
    const ticket = await findTicket(req);
    ticket.status = req.valid.body.status;
    await ticket.save();
    await audit(req, 'ticket.status', ticket, req.valid.body);
    ok(res, ticket);
  },
};

// Queued: the notification worker walks every user in batches of 500 (see workers/notification.worker.js)
export async function broadcast(req, res) {
  const { title, body, app, link, image } = req.valid.body;
  const users = await User.countDocuments({ type: app, isActive: true });
  const job = await queues.notification.add('broadcast', { app, title, body, type: 'promo', link, image }, { priority: 10, removeOnComplete: 200, removeOnFail: 200 });
  await audit(req, 'broadcast', null, { ...req.valid.body, job: job.id });
  ok(res, { jobId: job.id, users }, 202);
}

export async function broadcastStatus(req, res) {
  const job = await queues.notification.getJob(req.params.id);
  if (!job || job.name !== 'broadcast') throw new ApiError(404, 'Broadcast not found');
  const state = await job.getState();
  ok(res, { state, progress: job.progress || null, result: job.returnvalue || null, error: job.failedReason || null });
}

export async function myNotifications(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const query = { user: req.user._id };
  const [items, total] = await Promise.all([
    Notification.find(query).sort('-createdAt').skip(skip).limit(limit).lean(), Notification.countDocuments(query),
  ]);
  ok(res, items, 200, { page, limit, total });
}

export async function readAll(req, res) {
  await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
  ok(res, { read: true });
}

/* ---------- Abandoned-cart reminders ---------- */

const msg = z.object({ title: z.string().trim().min(1).max(80), body: z.string().trim().min(1).max(200) });
export const cartReminderSchema = z.object({
  enabled: z.boolean(),
  firstAfterMinutes: z.number().int().min(15).max(24 * 60),
  secondEnabled: z.boolean(),
  secondAfterHours: z.number().int().min(2).max(7 * 24),
  quietStart: z.number().int().min(0).max(23),
  quietEnd: z.number().int().min(0).max(23),
  first: msg,
  second: msg,
}).refine((v) => v.secondAfterHours * 60 > v.firstAfterMinutes, { message: 'Second reminder must come after the first', path: ['secondAfterHours'] });

async function cartStats() {
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const [sent, waiting, reminded] = await Promise.all([
    Notification.countDocuments({ type: 'cart_reminder', createdAt: { $gt: weekAgo } }),
    Cart.countDocuments({ 'items.0': { $exists: true }, updatedAt: { $gt: weekAgo } }),
    Notification.find({ type: 'cart_reminder', createdAt: { $gt: weekAgo } }).select('user createdAt').lean(),
  ]);
  // Recovered = reminded customer placed an order within 48h of the reminder
  let recovered = 0;
  for (const n of reminded.slice(0, 2000)) {
    if (await Order.exists({ user: n.user, createdAt: { $gt: n.createdAt, $lt: new Date(+n.createdAt + 48 * 3600000) }, status: { $nin: ['pending_payment', 'payment_failed'] } })) recovered++;
  }
  return { sent7d: sent, activeCarts7d: waiting, recovered7d: recovered };
}

export const cartReminder = {
  get: async (req, res) => ok(res, { config: await getCartReminder(), stats: await cartStats() }),
  save: async (req, res) => {
    const doc = await saveCartReminder(req.valid.body, req.user._id);
    await audit(req, 'cart_reminder.save', doc, req.valid.body);
    ok(res, doc.value);
  },
  // Runs one pass now (respects enabled + quiet hours), handy for testing
  run: async (req, res) => ok(res, await sendCartReminders()),
};
