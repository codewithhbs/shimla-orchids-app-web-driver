import mongoose from 'mongoose';
import { Order, Payment, Refund, User, WalletTxn } from '../../models/index.js';
import { ApiError } from '../../utils/ApiError.js';
import { refundLines, refundedAmount } from '../../utils/refundMath.js';
import { getSetting } from './checkout.js';

export async function creditWallet({ user, amount, order, session }) {
  const u = await User.findByIdAndUpdate(user, { $inc: { walletBalance: amount } }, { returnDocument: 'after', session });
  await WalletTxn.create([{ user, type: 'credit', reason: 'refund', amount, order: order._id, balanceAfter: u.walletBalance, note: `Refund for ${order.number}` }], { session });
}

// Order.paymentStatus follows its refunds: a one-item refund must not mark the whole order refunded
export async function syncPaymentStatus(orderId, session = null) {
  const order = await Order.findById(orderId).session(session);
  if (!order) return;
  const refunds = await Refund.find({ order: orderId }).session(session);
  const sent = refunds.filter((r) => ['initiated', 'refunded'].includes(r.status));
  if (!sent.length) return;
  const total = sent.reduce((s, r) => s + r.amount, 0);
  const status = sent.some((r) => r.status === 'initiated') ? 'refund_initiated' : total >= order.total ? 'refunded' : 'partially_refunded';
  await Order.updateOne({ _id: orderId }, { paymentStatus: status }, { session });
}

// Only online payments can go back through Razorpay. COD and wallet money goes to the wallet
export const canRefundOriginal = (payment) => Boolean(payment?.method === 'online' && payment.razorpayPaymentId);

export async function refundWindow(order) {
  const hours = Number(await getSetting('refund_window_hours', order.store)) || 48;
  const at = [...order.statusHistory].reverse().find((h) => h.status === 'delivered')?.at;
  const until = at ? new Date(at.getTime() + hours * 3600_000) : null;
  return { hours, until, open: Boolean(until && until > new Date()) };
}

// Creates one refund request for selected items (or a custom amount for staff)
export async function requestRefund({ orderId, userId, items, amount, reason, destination, requestedBy, checkWindow }) {
  let refund;
  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findOne({ _id: orderId, ...(userId && { user: userId }) }).session(session);
    if (!order) throw new ApiError(404, 'Order not found');
    // Writing the order makes two parallel requests conflict, so an item cannot be refunded twice
    await Order.updateOne({ _id: order._id }, { $inc: { refundSeq: 1 } }, { session });
    if (checkWindow) {
      if (!['delivered', 'completed'].includes(order.status)) throw new ApiError(409, 'Refund can be requested after delivery');
      if (!(await refundWindow(order)).open) throw new ApiError(409, 'Refund time for this order is over');
    }
    const payment = await Payment.findOne({ order: order._id, status: 'paid' }).session(session);
    if (!payment) throw new ApiError(409, 'No paid payment for this order');
    const refunds = await Refund.find({ order: order._id }).session(session);
    const lines = items?.length ? refundLines(order, refunds, items) : [];
    const left = payment.amount - refundedAmount(refunds);
    const value = items?.length ? Math.min(lines.reduce((s, l) => s + l.amount, 0), left) : amount;
    if (!value || value < 1 || value > left) throw new ApiError(409, 'Refund exceeds paid amount');
    [refund] = await Refund.create([{
      order: order._id, payment: payment._id, user: order.user, amount: value, reason, items: lines, requestedBy,
      destination: destination === 'original' && canRefundOriginal(payment) ? 'original' : 'wallet',
    }], { session });
  });
  return refund;
}

// Order cancelled after payment: give back whatever is not already refunded. Runs inside the cancel transaction
export async function refundOnCancel({ order, reason, destination, session }) {
  const payment = await Payment.findOne({ order: order._id, status: 'paid' }).session(session);
  if (!payment) return;
  const refunds = await Refund.find({ order: order._id }).session(session);
  const amount = payment.amount - refundedAmount(refunds);
  if (amount <= 0) return;
  const toWallet = destination !== 'original' || !canRefundOriginal(payment);
  await Refund.create([{ order: order._id, payment: payment._id, user: order.user, amount, reason, destination: toWallet ? 'wallet' : 'original', status: toWallet ? 'refunded' : 'requested' }], { session });
  if (toWallet) {
    await creditWallet({ user: order.user, amount, order, session });
    order.paymentStatus = 'refunded';
  }
}
