import { Cart, Order, User } from '../models/index.js';
import { notify } from '../controllers/admin/_helpers.js';
import { priceItems } from '../controllers/shared/checkout.js';
import { getSetting, saveSetting } from './appConfig.js';
import { logger } from '../config/logger.js';

// Abandoned-cart reminders. A BullMQ repeat job (queues/schedules.js, every 15 min) calls sendCartReminders().
// Stage 1 after `firstAfterMinutes` of no cart change, stage 2 after `secondAfterHours`. Any cart change
// resets the counter (cart.controller sets reminders = 0), so a customer gets at most 2 pushes per cart.
export const CART_REMINDER_KEY = 'marketing.cart_reminder';
export const CART_REMINDER_DEFAULT = {
  enabled: true,
  firstAfterMinutes: 60,
  secondEnabled: true,
  secondAfterHours: 24,
  quietStart: 21, // no pushes from 21:00 ...
  quietEnd: 9, // ... to 09:00 IST
  first: { title: 'Your cart is waiting 🛒', body: '{items} {is_are} still in your cart. Checkout now before they sell out!' },
  second: { title: 'Still thinking? 🍎', body: 'Your cart worth {amount} is saved. Order now and get it fresh.' },
};

const MAX_AGE_MS = 7 * 86400000; // carts older than this are left alone (no reminders on first deploy for stale carts)
const BATCH = 300;

export const getCartReminder = () => getSetting(CART_REMINDER_KEY, CART_REMINDER_DEFAULT);
export const saveCartReminder = (value, userId) => saveSetting(CART_REMINDER_KEY, value, userId);

const istHour = () => Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hourCycle: 'h23' }));
export function inQuietHours(cfg, hour = istHour()) {
  const { quietStart: s, quietEnd: e } = cfg;
  if (s === e) return false;
  return s > e ? hour >= s || hour < e : hour >= s && hour < e;
}

const rs = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;
function fill(text, { names, count, amount }) {
  const items = count === 1 ? names[0] : count === 2 ? `${names[0]} and ${names[1]}` : `${names[0]}, ${names[1]} and ${count - 2} more`;
  return text.replaceAll('{items}', items).replaceAll('{count}', String(count)).replaceAll('{amount}', rs(amount)).replaceAll('{is_are}', count === 1 ? 'is' : 'are');
}

async function remindStage(cfg, stage) {
  const now = Date.now();
  const waitMs = stage === 0 ? cfg.firstAfterMinutes * 60000 : cfg.secondAfterHours * 3600000;
  const carts = await Cart.find({
    reminders: stage,
    updatedAt: { $lt: new Date(now - waitMs), $gt: new Date(now - MAX_AGE_MS) },
    'items.0': { $exists: true },
  }).sort('updatedAt').limit(BATCH).lean();
  if (!carts.length) return 0;

  const users = new Set((await User.find({ _id: { $in: carts.map((c) => c.user) }, type: 'customer', isActive: true, deletedAt: null }).distinct('_id')).map(String));
  let sent = 0;
  for (const cart of carts) {
    try {
      // Claim first (atomic, no timestamp bump) so parallel workers never double send
      const claim = await Cart.updateOne(
        { _id: cart._id, reminders: stage, updatedAt: cart.updatedAt },
        { $set: { reminders: stage + 1, remindedAt: new Date() } },
        { timestamps: false },
      );
      if (!claim.modifiedCount || !users.has(String(cart.user))) continue;
      // Customer already placed (or is paying for) an order after this cart changed
      const ordered = await Order.exists({ user: cart.user, createdAt: { $gt: cart.updatedAt }, status: { $ne: 'payment_failed' } });
      if (ordered) continue;
      const lines = (await priceItems(cart.store, cart.items)).filter((l) => l.available && l.name);
      if (!lines.length) continue; // everything went out of stock: nothing worth reminding about
      const vars = { names: lines.map((l) => l.name), count: lines.length, amount: lines.reduce((s, l) => s + l.total, 0) };
      const msg = stage === 0 ? cfg.first : cfg.second;
      const image = lines.find((l) => /^https:\/\//.test(l.image || ''))?.image;
      await notify([cart.user], 'customer', fill(msg.title, vars), fill(msg.body, vars), undefined, { type: 'cart_reminder', link: '/cart', image });
      sent++;
    } catch (err) {
      logger.error({ err, cart: cart._id }, 'Cart reminder failed');
    }
  }
  return sent;
}

export async function sendCartReminders() {
  const cfg = await getCartReminder();
  if (!cfg.enabled || inQuietHours(cfg)) return { sent: 0, skipped: cfg.enabled ? 'quiet-hours' : 'disabled' };
  let sent = await remindStage(cfg, 0);
  if (cfg.secondEnabled) sent += await remindStage(cfg, 1);
  if (sent) logger.info({ sent }, 'Cart reminders sent');
  return { sent };
}
