import { PutObjectCommand } from '@aws-sdk/client-s3';
import { Order, Counter, Vendor } from '../models/index.js';
import { getR2 } from '../config/r2.js';
import { getSetting } from '../controllers/shared/checkout.js';
import { buildInvoice } from '../controllers/shared/invoice.js';

// Indian financial year, e.g. 2026-27
function financialYear(date) {
  const [y, m] = date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String(start + 1).slice(2)}`;
}

export default async function invoice({ data }) {
  const order = await Order.findById(data.orderId);
  if (!order || !['delivered', 'completed'].includes(order.status)) return;
  if (!order.invoiceNumber) {
    const fy = financialYear(new Date());
    const counter = await Counter.findOneAndUpdate({ key: `invoice:${fy}` }, { $inc: { value: 1 } }, { upsert: true, returnDocument: 'after' });
    await Order.updateOne({ _id: order._id, invoiceNumber: null }, { invoiceNumber: `SO/${fy}/${String(counter.value).padStart(5, '0')}` });
    order.invoiceNumber = (await Order.findById(order._id).select('invoiceNumber')).invoiceNumber;
  }
  const business = {
    name: (await getSetting('business_name', order.store)) || 'Shimla Orchids',
    address: await getSetting('business_address', order.store),
    gstin: await getSetting('gstin', order.store),
    state: await getSetting('business_state', order.store),
  };
  const buyer = order.vendor ? await Vendor.findById(order.vendor).select('name address mobile gstin creditDays').lean() : null;
  const key = `invoices/${order._id}.pdf`;
  const { client, cfg } = await getR2();
  await client.send(new PutObjectCommand({ Bucket: cfg.privateBucket, Key: key, Body: await buildInvoice({ ...order.toObject(), buyer, deliveredAt: order.statusHistory.find((h) => h.status === 'delivered')?.at }, business), ContentType: 'application/pdf' }));
  await Order.updateOne({ _id: order._id }, { invoiceKey: key });
}
