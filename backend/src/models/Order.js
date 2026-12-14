import mongoose from 'mongoose';
import { ref, money, point } from './_shared.js';

export const ORDER_STATUS = ['pending_payment', 'placed', 'accepted', 'processing', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'payment_failed'];

const schema = new mongoose.Schema({
  number: { type: String, required: true, unique: true },
  user: ref('User', true),
  store: ref('Store', true),
  items: [{
    variant: ref('ProductVariant', true),
    name: String, label: String, image: String, hsn: String,
    pack: mongoose.Schema.Types.ObjectId, packSize: { type: Number, default: 1 }, // bulk unit: stock used = quantity × packSize taxPercent: Number, discount: Number,
    price: money, quantity: { type: Number, required: true, min: 1 }, total: money,
  }],
  address: ref('Address'),
  addressSnapshot: { name: String, mobile: String, line1: String, landmark: String, state: String, pincode: String, location: point },
  coupon: ref('Coupon'),
  slot: ref('DeliverySlot'),
  deliveryTime: { from: Date, to: Date },
  deliveryTimeHistory: [{ from: Date, to: Date, reason: String, by: ref('User'), at: { type: Date, default: Date.now } }],
  subtotal: money, discount: money, deliveryCharge: money, tax: money, total: money,
  paymentMethod: { type: String, enum: ['online', 'cod', 'wallet', 'credit'], required: true },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refund_initiated', 'partially_refunded', 'refunded'], default: 'pending' },
  status: { type: String, enum: ORDER_STATUS, default: 'placed' },
  statusHistory: [{ status: { type: String, enum: ORDER_STATUS }, by: ref('User'), note: String, at: { type: Date, default: Date.now } }],
  seenByAdminAt: Date,
  channel: { type: String, enum: ['retail', 'vendor'], default: 'retail' }, // vendor = bulk order
  vendor: ref('Vendor'),
  poNumber: { type: String, maxlength: 40 }, // vendor's own purchase order number
  refundSeq: { type: Number, default: 0 },
  deliveryTaxPercent: { type: Number, default: 0 },
  deliveryHsn: String,
  invoiceNumber: String,
  invoiceKey: String,
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });
schema.index({ store: 1, status: 1, createdAt: -1 });

export default mongoose.model('Order', schema);
