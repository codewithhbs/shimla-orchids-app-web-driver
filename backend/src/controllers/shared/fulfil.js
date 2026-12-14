import { Inventory, StockMovement, Payment, DriverEarning } from '../../models/index.js';
import { queues } from '../../queues/index.js';
import { logger } from '../../config/logger.js';
import { ApiError } from '../../utils/ApiError.js';
import { getSetting } from './checkout.js';

// Used by both admin and driver. Must run inside a transaction
export async function completeDelivery(order, delivery, actorId, session) {
  for (const item of order.items) {
    const units = item.quantity * (item.packSize || 1);
    const stock = await Inventory.findOneAndUpdate(
      { store: order.store, variant: item.variant, reserved: { $gte: units }, stock: { $gte: units } },
      { $inc: { stock: -units, reserved: -units } }, { returnDocument: 'after', session },
    );
    if (!stock) throw new ApiError(409, `Stock mismatch for ${item.name || item.variant}`);
    await StockMovement.create([{ inventory: stock._id, type: 'sale', quantity: -units, order: order._id, by: actorId }], { session });
  }
  Object.assign(delivery, { status: 'delivered', deliveredAt: new Date() });
  if (order.paymentMethod === 'cod') {
    order.paymentStatus = 'paid';
    await Payment.findOneAndUpdate(
      { order: order._id, method: 'cod' },
      { $set: { status: 'paid', collectedBy: delivery.driver }, $setOnInsert: { user: order.user, amount: order.total } },
      { upsert: true, session },
    );
  }
  const amount = Number(await getSetting('driver_earning', order.store)) || 0;
  if (amount > 0) {
    await DriverEarning.updateOne(
      { delivery: delivery._id }, { $setOnInsert: { driver: delivery.driver, amount } }, { upsert: true, session },
    );
  }
  order.status = 'delivered';
  order.statusHistory.push({ status: 'delivered', by: actorId });
}

export async function queueInvoice(orderId) {
  // Clears an old finished or failed job so it can run again
  await queues.invoice.remove(`invoice-${orderId}`).catch(() => {});
  await queues.invoice.add('generate', { orderId: String(orderId) }, { jobId: `invoice-${orderId}` })
    .catch((err) => logger.error({ err }, 'Invoice not queued'));
}
