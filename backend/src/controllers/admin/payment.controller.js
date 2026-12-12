import mongoose from 'mongoose';
import { z } from 'zod';
import { Payment, Refund, Order } from '../../models/index.js';
import { razorpay } from '../../services/integrations.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { crud } from './_crud.js';
import { audit, notify } from './_helpers.js';
import { requestRefund, creditWallet, syncPaymentStatus } from '../shared/refunds.js';
import { refundedAmount } from '../../utils/refundMath.js';

export const payments = crud(Payment, { fields: [], filters: ['status', 'method', 'order'], search: ['razorpayPaymentId', 'razorpayOrderId'], populate: 'order user' });
export const refunds = crud(Refund, { fields: [], filters: ['status', 'order'], populate: 'order user payment' });

const id = z.string().regex(/^[a-f\d]{24}$/i);
export const schemas = {
  // Either pick items (amount is calculated) or type an amount
  create: z.object({
    order: id, amount: z.number().int().min(100).optional(), reason: z.string().max(300),
    items: z.array(z.object({ variant: id, quantity: z.number().int().min(1) })).max(100).optional(),
    destination: z.enum(['original', 'wallet']).default('original'),
  }).refine((v) => v.amount || v.items?.length, { message: 'Choose items or enter an amount', path: ['amount'] }),
  decide: z.object({ status: z.enum(['approved', 'rejected']) }),
};

async function checkLimit(payment, amount, skipId) {
  const others = await Refund.find({ order: payment.order, _id: { $ne: skipId } });
  if (refundedAmount(others) + amount > payment.amount) throw new ApiError(409, 'Refund exceeds paid amount');
}

export async function createRefund(req, res) {
  const { order, amount, reason, items, destination } = req.valid.body;
  const refund = await requestRefund({ orderId: order, items, amount, reason, destination, requestedBy: req.user._id });
  await audit(req, 'refund.create', refund);
  ok(res, refund, 201);
}

const told = (refund, status) => notify([refund.user], 'customer', 'Refund update', `Refund of Rs ${refund.amount / 100} ${status}`, refund.order, { type: 'refund', link: `/order/refund/${refund.order}` });

// Approving a wallet refund pays it at once; Razorpay refunds are sent with /initiate
export async function decide(req, res) {
  const { status } = req.valid.body;
  let refund;
  await mongoose.connection.transaction(async (session) => {
    refund = await Refund.findOne({ _id: req.params.id, status: 'requested' }).session(session);
    if (!refund) throw new ApiError(409, 'Refund is not pending');
    refund.status = status;
    refund.handledBy = req.user._id;
    if (status === 'approved' && refund.destination === 'wallet') {
      const order = await Order.findById(refund.order).session(session);
      await creditWallet({ user: refund.user, amount: refund.amount, order, session });
      refund.status = 'refunded';
    }
    await refund.save({ session });
    await syncPaymentStatus(refund.order, session);
  });
  await audit(req, 'refund.decide', refund, req.valid.body);
  await told(refund, refund.status === 'refunded' ? 'added to your wallet' : refund.status);
  ok(res, refund);
}

async function finish(refund, status) {
  refund.status = status;
  await refund.save();
  await syncPaymentStatus(refund.order);
  await told(refund, status);
}

// Online: calls Razorpay. COD: refund manually, then use /complete
export async function initiate(req, res) {
  const pending = await Refund.findById(req.params.id).populate('payment');
  const payment = pending?.payment;
  if (!payment?.razorpayPaymentId || pending.destination === 'wallet') throw new ApiError(409, 'No online payment to refund');
  await checkLimit(payment, pending.amount, pending._id);
  // Claim first so a double click cannot refund twice
  const refund = await Refund.findOneAndUpdate({ _id: pending._id, status: 'approved' }, { status: 'initiated', handledBy: req.user._id }, { returnDocument: 'after' });
  if (!refund) throw new ApiError(409, 'Refund is not approved');
  try {
    const result = await (await razorpay()).payments.refund(payment.razorpayPaymentId, { amount: refund.amount, notes: { refundId: refund.id } });
    refund.gatewayRefundId = result.id;
    await finish(refund, result.status === 'processed' ? 'refunded' : 'initiated');
  } catch (err) {
    // Revert only on a clear rejection. Unknown result stays "initiated": check Razorpay
    if (err.statusCode >= 400 && err.statusCode < 500) {
      await Refund.updateOne({ _id: refund._id }, { status: 'approved' });
      throw new ApiError(502, err.error?.description || 'Gateway rejected refund');
    }
    throw new ApiError(502, 'Refund result unknown. Check Razorpay dashboard');
  }
  await audit(req, 'refund.initiate', refund);
  ok(res, refund);
}

export async function complete(req, res) {
  const refund = await Refund.findOne({ _id: req.params.id, destination: { $ne: 'wallet' }, status: { $in: ['approved', 'initiated'] } });
  if (!refund) throw new ApiError(409, 'Refund cannot be completed');
  refund.handledBy = req.user._id;
  await finish(refund, 'refunded');
  await audit(req, 'refund.complete', refund);
  ok(res, refund);
}
