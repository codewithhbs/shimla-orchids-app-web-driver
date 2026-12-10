import mongoose from 'mongoose';
import { ref, money } from './_shared.js';

// Customer wallet ledger. Balance lives on User.walletBalance; every change writes one row here.
// type: credit (topup / refund / admin) or debit (order). Pending rows are top-ups awaiting Razorpay.
const schema = new mongoose.Schema({
  user: ref('User', true),
  type: { type: String, enum: ['credit', 'debit'], required: true },
  reason: { type: String, enum: ['topup', 'order', 'refund', 'admin'], required: true },
  amount: { ...money, required: true },
  status: { type: String, enum: ['pending', 'success', 'failed'], default: 'success' },
  balanceAfter: money,
  order: ref('Order'),
  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: String,
  note: String,
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });

export default mongoose.model('WalletTxn', schema);
