import { Order, Store, DeliverySlot, Inventory, User } from '../models/index.js';
import { failUnpaid, getSetting, PAYMENT_WINDOW_MS } from '../controllers/shared/checkout.js';
import { queueInvoice } from '../controllers/shared/fulfil.js';
import { notify } from '../controllers/admin/_helpers.js';
import { sendCartReminders } from '../services/cartReminder.js';

// Setting "slot_template": [{ start: "07:00", end: "10:00", capacity: 20 }]
async function createSlots() {
  for (const store of await Store.find({ isActive: true })) {
    const template = await getSetting('slot_template', store._id);
    if (!Array.isArray(template)) continue;
    for (let day = 0; day < 3; day++) {
      const date = new Date(Date.now() + day * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      for (const { start, end, capacity = 20 } of template) {
        await DeliverySlot.updateOne({ store: store._id, date, start }, { $setOnInsert: { end, capacity } }, { upsert: true });
      }
    }
  }
}

async function lowStock() {
  for (const store of await Store.find({ isActive: true })) {
    const count = await Inventory.countDocuments({ store: store._id, isAvailable: true, $expr: { $lte: [{ $subtract: ['$stock', '$reserved'] }, '$lowStockAt'] } });
    if (!count) continue;
    const admins = await User.find({ type: 'staff', isActive: true, $or: [{ stores: { $size: 0 } }, { stores: store._id }] }).distinct('_id');
    await notify(admins, 'admin', 'Low stock', `${count} items low in ${store.name}`);
  }
}

// Safety net for lost expiry jobs, plus auto complete and missing invoices
async function sweep() {
  const unpaid = await Order.find({ status: 'pending_payment', createdAt: { $lt: new Date(Date.now() - PAYMENT_WINDOW_MS) } }).limit(200).select('_id');
  for (const o of unpaid) await failUnpaid(o._id);
  const dayAgo = new Date(Date.now() - 86400000);
  await Order.updateMany({ status: 'delivered', updatedAt: { $lt: dayAgo } }, { status: 'completed', $push: { statusHistory: { status: 'completed', at: new Date() } } });
  const missing = await Order.find({ status: { $in: ['delivered', 'completed'] }, invoiceKey: null, updatedAt: { $gt: new Date(Date.now() - 7 * 86400000) } }).limit(100).select('_id');
  for (const o of missing) await queueInvoice(o._id);
}

const handlers = { expire: (job) => failUnpaid(job.data.orderId), slots: createSlots, 'low-stock': lowStock, sweep, 'cart-reminders': sendCartReminders };

export default async function order(job) {
  if (!handlers[job.name]) throw new Error(`Unknown order job: ${job.name}`);
  return handlers[job.name](job);
}
