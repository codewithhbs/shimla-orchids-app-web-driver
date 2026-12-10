import { queues } from './index.js';

const tz = 'Asia/Kolkata';

export async function registerSchedules() {
  await queues.order.upsertJobScheduler('slots', { pattern: '5 0 * * *', tz }, { name: 'slots' });
  await queues.order.upsertJobScheduler('low-stock', { pattern: '0 8 * * *', tz }, { name: 'low-stock' });
  await queues.order.upsertJobScheduler('sweep', { every: 10 * 60 * 1000 }, { name: 'sweep' });
  // Abandoned-cart push reminders (settings: admin > Marketing > Cart reminders)
  await queues.order.upsertJobScheduler('cart-reminders', { every: 15 * 60 * 1000 }, { name: 'cart-reminders' });
  await queues.order.add('slots', {});
}
