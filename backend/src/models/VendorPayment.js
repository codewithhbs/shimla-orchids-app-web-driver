import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

// Money received from a bulk vendor against credit orders (or a credit note)
const schema = new mongoose.Schema({
  vendor: ref('Vendor', true),
  amount: money, // paise
  mode: { type: String, enum: ['cash', 'upi', 'bank', 'cheque', 'razorpay', 'credit_note'], required: true },
  reference: String,
  note: String,
  status: { type: String, enum: ['created', 'paid'], default: 'paid' }, // created = Razorpay not finished
  razorpayOrderId: { type: String, index: { unique: true, sparse: true } },
  razorpayPaymentId: String,
  paidAt: { type: Date, default: Date.now },
  createdBy: ref('User'),
}, { timestamps: true });
schema.index({ vendor: 1, status: 1, paidAt: 1 });

export default mongoose.model('VendorPayment', schema);
